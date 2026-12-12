/**
 * WiFiDrop signalling hub + admin.
 *
 * Responsibilities:
 *  - presence, private rooms, 6-digit PIN rendezvous, SDP/ICE signalling
 *  - optional text/file relay (only used when a client turns strict mode off)
 *  - global, admin-only observability (online count, sessions, per-connection
 *    IP + coarse country, message/byte counters)
 *
 * The hub NEVER stores file contents. In strict mode (the default) file bytes
 * never reach Cloudflare at all.
 *
 * Admin auth: username + password (PBKDF2) + TOTP (Google Authenticator),
 * configured on first visit to /admin. Session is an HttpOnly signed cookie.
 * Roles: owner (full), operator (moderation), viewer (read-only).
 */

import { adminHtml } from "./admin"

export interface Env {
  HUB: DurableObjectNamespace
  STATS: DurableObjectNamespace
  ALLOWED_ORIGINS?: string
  ADMIN_SETUP_TOKEN?: string
}

type Attachment = {
  peerId: string
  name: string
  room: string
  connId: string
  ip: string
  country: string
  city: string
  ua: string
  streamTo: string | null
  streamTransfer: string | null
}

type Counters = { bytes: number; msgs: number; flushedBytes: number; flushedMsgs: number; lastFlush: number }

type PinRoom = { offer: string; answer: string | null; at: number }
type PeerSummary = { id: string; name: string }

const PIN_TTL_MS = 10 * 60 * 1000
const MAX_PIN_BYTES = 64 * 1024
const MAX_PEERS_PER_ROOM = 64
const MAX_PIN_FAILS = 8
const PIN_FAIL_WINDOW = 10 * 60 * 1000
const CONN_TTL_MS = 24 * 60 * 60 * 1000
const MAX_RECENT = 500

// ---------------------------------------------------------------- utilities

function json(data: unknown, status = 200, extra?: HeadersInit): Response {
  const headers = new Headers(extra)
  headers.set("content-type", "application/json; charset=utf-8")
  headers.set("cache-control", "no-store")
  headers.set("x-content-type-options", "nosniff")
  headers.set("referrer-policy", "no-referrer")
  return new Response(JSON.stringify(data), { status, headers })
}

function sanitizeRoom(raw: string | null): string {
  const value = (raw ?? "").trim().toLowerCase()
  const clean = value.replace(/[^a-z0-9_-]/g, "").slice(0, 48)
  return clean || "main"
}

function sanitizePeer(raw: string | null): string {
  return (raw ?? "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40)
}

function sanitizeName(raw: string | null): string {
  return (raw ?? "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 40)
}

function clientMeta(request: Request): { ip: string; country: string; city: string; ua: string } {
  const ip = request.headers.get("CF-Connecting-IP") ?? ""
  const cf = (request as unknown as { cf?: Record<string, unknown> }).cf ?? {}
  const country = String(cf.country ?? "").slice(0, 8)
  const city = String(cf.city ?? "").slice(0, 64)
  const ua = (request.headers.get("User-Agent") ?? "").slice(0, 200)
  return { ip, country, city, ua }
}

function originAllowed(request: Request, env: Env): boolean {
  const raw = (env.ALLOWED_ORIGINS ?? "").trim()
  if (!raw) return true
  const origin = request.headers.get("Origin")
  if (!origin) return true // non-browser clients / same-origin
  const allowed = raw.split(",").map((o) => o.trim()).filter(Boolean)
  return allowed.includes(origin)
}

function bytesToHex(bytes: Uint8Array): string {
  let out = ""
  for (const b of bytes) out += b.toString(16).padStart(2, "0")
  return out
}

function bytesToBase64(bytes: Uint8Array): string {
  let s = ""
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s)
}

function bytesToBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
}

function base64ToBytes(input: string): Uint8Array {
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/")
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4)
  const bin = atob(padded)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i)
  return out
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"

function base32Encode(bytes: Uint8Array): string {
  let bits = 0
  let value = 0
  let out = ""
  for (const b of bytes) {
    value = (value << 8) | b
    bits += 8
    while (bits >= 5) {
      bits -= 5
      out += B32[(value >> bits) & 31]
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31]
  return out
}

function base32Decode(input: string): Uint8Array {
  const clean = input.toUpperCase().replace(/[^A-Z2-7]/g, "")
  let bits = 0
  let value = 0
  const out: number[] = []
  for (const ch of clean) {
    const idx = B32.indexOf(ch)
    if (idx < 0) continue
    value = (value << 5) | idx
    bits += 5
    if (bits >= 8) {
      bits -= 8
      out.push((value >> bits) & 0xff)
    }
  }
  return new Uint8Array(out)
}

async function pbkdf2(password: string, saltB64: string, iterations: number): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  )
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: base64ToBytes(saltB64), iterations, hash: "SHA-256" },
    key,
    256,
  )
  return bytesToHex(new Uint8Array(bits))
}

async function hmacBase64Url(keyB64: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    base64ToBytes(keyB64),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  )
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data))
  return bytesToBase64Url(new Uint8Array(sig))
}

async function totpAt(secret: string, counter: number): Promise<string> {
  const keyBytes = base32Decode(secret)
  const key = await crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: "HMAC", hash: "SHA-1" },
    false,
    ["sign"],
  )
  const msg = new ArrayBuffer(8)
  const dv = new DataView(msg)
  dv.setUint32(0, Math.floor(counter / 0x100000000))
  dv.setUint32(4, counter >>> 0)
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, msg))
  const offset = sig[sig.length - 1] & 0x0f
  const code =
    ((sig[offset] & 0x7f) << 24) |
    (sig[offset + 1] << 16) |
    (sig[offset + 2] << 8) |
    sig[offset + 3]
  return String(code % 1_000_000).padStart(6, "0")
}

async function verifyTotp(secret: string, input: string): Promise<boolean> {
  const clean = input.replace(/\D/g, "")
  if (clean.length !== 6) return false
  const step = Math.floor(Date.now() / 30_000)
  for (const delta of [-1, 0, 1]) {
    if ((await totpAt(secret, step + delta)) === clean) return true
  }
  return false
}

function parseCookies(request: Request): Record<string, string> {
  const header = request.headers.get("Cookie") ?? ""
  const out: Record<string, string> = {}
  for (const part of header.split(";")) {
    const idx = part.indexOf("=")
    if (idx < 0) continue
    out[part.slice(0, idx).trim()] = part.slice(idx + 1).trim()
  }
  return out
}

// ---------------------------------------------------------------- Worker entry

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "access-control-allow-origin": "*",
          "access-control-allow-methods": "GET,POST,OPTIONS",
          "access-control-allow-headers": "*",
          "access-control-max-age": "86400",
        },
      })
    }

    if (url.pathname === "/health") {
      return json({ status: "ok", service: "wifidrop-hub", rooms: true, admin: true })
    }

    if (url.pathname === "/status") {
      const cors = { "access-control-allow-origin": "*" }
      try {
        const id = env.STATS.idFromName("global")
        const res = await env.STATS.get(id).fetch("https://stats.internal/status")
        const data = (await res.json()) as Record<string, unknown>
        return json(
          {
            paused: Boolean(data.paused),
            message: String(data.message ?? ""),
            maintenance: Boolean(data.maintenance),
            maintenanceMessage: String(data.maintenanceMessage ?? ""),
          },
          200,
          cors,
        )
      } catch {
        return json(
          { paused: false, message: "", maintenance: false, maintenanceMessage: "" },
          200,
          cors,
        )
      }
    }

    if (url.pathname === "/api/discover") {
      return json({ self: null, port: null, devices: [] })
    }

    // Admin UI (served same-origin so the auth cookie stays first-party).
    if (url.pathname === "/admin" || url.pathname === "/admin/") {
      return new Response(adminHtml(), {
        headers: {
          "content-type": "text/html; charset=utf-8",
          "cache-control": "no-store",
          "x-content-type-options": "nosniff",
          "x-frame-options": "DENY",
          "referrer-policy": "no-referrer",
          "content-security-policy":
            "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
        },
      })
    }

    if (url.pathname.startsWith("/admin/")) {
      // Lock admin API to the admin page origin (or an explicitly allowed one).
      const origin = request.headers.get("Origin")
      if (origin) {
        const extra = (env.ALLOWED_ORIGINS ?? "")
          .split(",")
          .map((o) => o.trim())
          .filter(Boolean)
        if (origin !== url.origin && !extra.includes(origin)) {
          return json({ error: "Origin not allowed" }, 403)
        }
      }
      const meta = clientMeta(request)
      const gate = await checkGate(env, meta.ip, "admin", 60, 60_000)
      if (!gate.allowed) return json({ error: "Too many attempts - try again shortly" }, 429)
      const headers = new Headers(request.headers)
      headers.set("x-wd-ip", meta.ip)
      headers.set("x-wd-country", meta.country)
      headers.set("x-wd-city", meta.city)
      const forwarded = new Request(request, { headers })
      const id = env.STATS.idFromName("global")
      return env.STATS.get(id).fetch(forwarded)
    }

    if (url.pathname === "/ws") {
      const upgrade = (request.headers.get("Upgrade") ?? "").toLowerCase()
      if (upgrade !== "websocket") {
        return json({ error: "Expected a WebSocket upgrade" }, 426)
      }
      if (!originAllowed(request, env)) {
        return json({ error: "Origin not allowed" }, 403)
      }

      const meta = clientMeta(request)
      const gate = await checkGate(env, meta.ip, "ws", 20, 60_000)
      if (!gate.allowed) {
        if (gate.paused) {
          return json({ error: gate.message || "WiFiDrop is paused" }, 503)
        }
        if (gate.maintenance) {
          return json({ error: gate.message || "Signalling is paused for maintenance" }, 503)
        }
        if (gate.blocked) return json({ error: "Access denied" }, 403)
        return json({ error: "Too many connection attempts" }, 429)
      }

      const room = sanitizeRoom(url.searchParams.get("room"))
      const id = env.HUB.idFromName(room)

      const headers = new Headers(request.headers)
      headers.set("x-wd-ip", meta.ip)
      headers.set("x-wd-country", meta.country)
      headers.set("x-wd-city", meta.city)
      headers.set("x-wd-ua", meta.ua)
      const forwarded = new Request(request, { headers })
      return env.HUB.get(id).fetch(forwarded)
    }

    if (url.pathname === "/") {
      return json({
        service: "wifidrop-hub",
        note: "Signalling only. File bytes travel peer-to-peer.",
        endpoints: ["/ws?peer=&name=&room=", "/health", "/api/discover"],
      })
    }

    return json({ error: "Not found" }, 404)
  },
}

type Gate = {
  allowed: boolean
  blocked?: boolean
  maintenance?: boolean
  paused?: boolean
  message?: string
}

async function checkGate(
  env: Env,
  ip: string,
  kind: string,
  limit: number,
  windowMs: number,
): Promise<Gate> {
  try {
    const id = env.STATS.idFromName("global")
    const res = await env.STATS.get(id).fetch("https://stats.internal/rate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ip, kind, limit, windowMs }),
    })
    const data = (await res.json()) as Gate
    return {
      allowed: data.allowed !== false,
      blocked: Boolean(data.blocked),
      maintenance: Boolean(data.maintenance),
      paused: Boolean(data.paused),
      message: typeof data.message === "string" ? data.message : undefined,
    }
  } catch {
    return { allowed: true }
  }
}

// ---------------------------------------------------------------- Room Durable Object

export class Hub implements DurableObject {
  private state: DurableObjectState
  private env: Env
  private counters = new Map<string, Counters>()
  private pinFails = new Map<string, { n: number; resetAt: number }>()
  private finalized = new Set<string>()

  constructor(state: DurableObjectState, env: Env) {
    this.state = state
    this.env = env
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url)

    // Internal moderation hook used by the admin DO. Never exposed publicly:
    // the outer Worker only forwards WebSocket upgrades to /ws.
    if (url.pathname === "/kick" && request.method === "POST") {
      const body = (await request.json().catch(() => ({}))) as { peerId?: string }
      const peerFilter = sanitizePeer(body.peerId ?? "")
      let kicked = 0
      for (const ws of this.state.getWebSockets()) {
        const meta = this.meta(ws)
        if (!meta) continue
        if (peerFilter && meta.peerId !== peerFilter) continue
        if (this.finalized.has(meta.connId)) continue
        this.finalize(ws, 4001, "removed by admin")
        kicked += 1
      }
      return json({ kicked })
    }

    const upgrade = (request.headers.get("Upgrade") ?? "").toLowerCase()
    if (upgrade !== "websocket") {
      return json({ error: "Expected a WebSocket upgrade" }, 426)
    }

    if (this.state.getWebSockets().length >= MAX_PEERS_PER_ROOM) {
      return new Response("Room is full", { status: 503 })
    }

    const room = sanitizeRoom(url.searchParams.get("room"))
    const peerId =
      sanitizePeer(url.searchParams.get("peer")) || crypto.randomUUID().replace(/-/g, "").slice(0, 12)
    const name = sanitizeName(url.searchParams.get("name")) || `Device-${peerId.slice(0, 4)}`
    const ip = request.headers.get("x-wd-ip") ?? ""
    const country = request.headers.get("x-wd-country") ?? ""
    const city = request.headers.get("x-wd-city") ?? ""
    const ua = request.headers.get("x-wd-ua") ?? ""

    const pair = new WebSocketPair()
    const client = pair[0]
    const server = pair[1]

    this.state.acceptWebSocket(server)

    const attachment: Attachment = {
      peerId,
      name,
      room,
      connId: `${peerId}:${crypto.randomUUID()}`,
      ip,
      country,
      city,
      ua,
      streamTo: null,
      streamTransfer: null,
    }
    server.serializeAttachment(attachment)

    for (const other of this.state.getWebSockets()) {
      if (other === server) continue
      const meta = other.deserializeAttachment() as Attachment | null
      if (meta?.peerId === peerId && !this.finalized.has(meta.connId)) {
        // Release the replaced connection's stats now, so a refresh never
        // leaves a ghost "online" row behind.
        this.finalize(other, 4000, "replaced")
      }
    }

    this.send(server, {
      type: "welcome",
      peer_id: peerId,
      name,
      peers: this.listPeers(peerId),
    })
    this.broadcast({ type: "peer_joined", peer: { id: peerId, name } }, peerId)

    this.report({
      op: "join",
      room,
      peerId,
      connId: attachment.connId,
      ip,
      country,
      city,
      ua,
    })

    return new Response(null, { status: 101, webSocket: client })
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    const meta = this.meta(ws)
    if (!meta) return

    const c = this.counters.get(meta.connId) ?? {
      bytes: 0,
      msgs: 0,
      flushedBytes: 0,
      flushedMsgs: 0,
      lastFlush: Date.now(),
    }

    if (typeof message !== "string") {
      c.bytes += message.byteLength
      c.msgs += 1
      this.counters.set(meta.connId, c)
      const target = meta.streamTo ? this.findByPeer(meta.streamTo) : null
      if (target) this.sendRaw(target, message)
      this.maybeFlush(meta, c)
      return
    }

    c.msgs += 1
    this.counters.set(meta.connId, c)
    this.maybeFlush(meta, c)

    let data: Record<string, unknown>
    try {
      data = JSON.parse(message) as Record<string, unknown>
    } catch {
      this.send(ws, { type: "error", message: "Invalid JSON" })
      return
    }

    await this.handleControl(ws, meta, data)
  }

  async webSocketClose(ws: WebSocket, code: number, reason: string, _wasClean: boolean): Promise<void> {
    this.finalize(ws, code, reason)
  }

  async webSocketError(ws: WebSocket, _error: unknown): Promise<void> {
    this.finalize(ws, 1011, "error")
  }

  private finalize(ws: WebSocket, code: number, reason: string): void {
    const meta = this.meta(ws)
    if (meta) {
      // Idempotent: a replaced/kicked socket can be finalised proactively and
      // then again by webSocketClose. Only the first call emits leave/report.
      if (this.finalized.has(meta.connId)) {
        try {
          ws.close(code, reason)
        } catch {
          // already closed
        }
        return
      }
      this.finalized.add(meta.connId)
      if (this.finalized.size > 5000) {
        this.finalized.clear()
        this.finalized.add(meta.connId)
      }

      const c = this.counters.get(meta.connId)
      this.counters.delete(meta.connId)
      const stillOnline = this.state
        .getWebSockets()
        .some((other) => other !== ws && this.meta(other)?.peerId === meta.peerId)
      if (!stillOnline) {
        this.broadcast({ type: "peer_left", peer_id: meta.peerId }, meta.peerId)
      }
      this.report({
        op: "leave",
        room: meta.room,
        peerId: meta.peerId,
        connId: meta.connId,
        bytes: c ? c.bytes - c.flushedBytes : 0,
        msgs: c ? c.msgs - c.flushedMsgs : 0,
      })
    }
    try {
      ws.close(code, reason)
    } catch {
      // already closed
    }
  }

  private maybeFlush(meta: Attachment, c: Counters): void {
    const now = Date.now()
    if (c.msgs - c.flushedMsgs >= 40 || now - c.lastFlush >= 5000) {
      const db = c.bytes - c.flushedBytes
      const dm = c.msgs - c.flushedMsgs
      c.flushedBytes = c.bytes
      c.flushedMsgs = c.msgs
      c.lastFlush = now
      this.report({
        op: "activity",
        room: meta.room,
        peerId: meta.peerId,
        connId: meta.connId,
        bytes: db,
        msgs: dm,
      })
    }
  }

  private report(payload: Record<string, unknown>): void {
    try {
      const id = this.env.STATS.idFromName("global")
      const promise = this.env.STATS.get(id).fetch("https://stats.internal/report", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      })
      this.state.waitUntil(promise.then(() => undefined).catch(() => undefined))
    } catch {
      // stats are best-effort; never break signalling
    }
  }

  // ------------------------------------------------------------- control

  private async handleControl(
    ws: WebSocket,
    meta: Attachment,
    data: Record<string, unknown>,
  ): Promise<void> {
    const type = String(data.type ?? "")

    if (type.startsWith("pin_")) {
      await this.handlePin(ws, type, data)
      return
    }

    if (type === "stream_start") {
      const targetId = String(data.to ?? "")
      const target = targetId ? this.findByPeer(targetId) : null
      if (!target) {
        this.send(ws, {
          type: "peer_offline",
          peer_id: targetId,
          transfer_id: data.transfer_id,
        })
        return
      }
      meta.streamTo = targetId
      meta.streamTransfer = String(data.transfer_id ?? "")
      ws.serializeAttachment(meta)
      const forwarded = { ...data }
      delete forwarded.to
      this.send(target, {
        ...forwarded,
        from: meta.peerId,
        from_name: meta.name,
      })
      return
    }

    if (type === "stream_end") {
      const targetId = meta.streamTo
      meta.streamTo = null
      meta.streamTransfer = null
      ws.serializeAttachment(meta)
      const target = targetId ? this.findByPeer(targetId) : null
      if (target) {
        const forwarded = { ...data }
        delete forwarded.to
        this.send(target, {
          ...forwarded,
          from: meta.peerId,
          from_name: meta.name,
        })
      }
      return
    }

    const targetId = String(data.to ?? "")
    if (!targetId) return
    const target = this.findByPeer(targetId)
    if (!target) {
      this.send(ws, {
        type: "peer_offline",
        peer_id: targetId,
        transfer_id: data.transfer_id,
      })
      return
    }

    const forwarded = { ...data }
    delete forwarded.to
    this.send(target, {
      ...forwarded,
      from: meta.peerId,
      from_name: meta.name,
    })
  }

  private async handlePin(
    ws: WebSocket,
    type: string,
    data: Record<string, unknown>,
  ): Promise<void> {
    const pin = String(data.pin ?? "").replace(/\D/g, "").slice(0, 6)
    const key = `pin:${pin}`

    if (type === "pin_join" || type === "pin_answer") {
      const fail = this.pinFails.get(pin)
      if (fail && fail.n >= MAX_PIN_FAILS && Date.now() < fail.resetAt) {
        this.send(ws, { type: "pin_error", message: "Too many attempts - wait a few minutes" })
        return
      }
    }

    const read = async (): Promise<PinRoom | null> => {
      if (pin.length !== 6) return null
      const room = await this.state.storage.get<PinRoom>(key)
      if (!room) return null
      if (Date.now() - room.at > PIN_TTL_MS) {
        await this.state.storage.delete(key)
        return null
      }
      return room
    }

    const failPin = (): void => {
      const current = this.pinFails.get(pin)
      if (current && Date.now() < current.resetAt) {
        current.n += 1
      } else {
        this.pinFails.set(pin, { n: 1, resetAt: Date.now() + PIN_FAIL_WINDOW })
      }
    }

    const clearPinFails = (): void => {
      this.pinFails.delete(pin)
    }

    if (type === "pin_offer") {
      const code = String(data.code ?? "").slice(0, MAX_PIN_BYTES)
      if (pin.length !== 6 || !code) {
        this.send(ws, { type: "pin_error", message: "Missing PIN or code" })
        return
      }
      const room: PinRoom = { offer: code, answer: null, at: Date.now() }
      await this.state.storage.put(key, room)
      clearPinFails()
      this.send(ws, { type: "pin_offer_ok", pin })
      return
    }

    if (type === "pin_join") {
      const room = await read()
      if (!room) {
        failPin()
        this.send(ws, { type: "pin_error", message: "No open invite for that PIN" })
        return
      }
      this.send(ws, { type: "pin_offer_code", pin, code: room.offer })
      return
    }

    if (type === "pin_answer") {
      const room = await read()
      const code = String(data.code ?? "").slice(0, MAX_PIN_BYTES)
      if (!room || !code) {
        failPin()
        this.send(ws, { type: "pin_error", message: "No invite for that PIN" })
        return
      }
      room.answer = code
      await this.state.storage.put(key, room)
      clearPinFails()
      this.send(ws, { type: "pin_answer_ok", pin })
      return
    }

    if (type === "pin_get_answer") {
      const room = await read()
      if (room?.answer) {
        this.send(ws, { type: "pin_answer_code", pin, code: room.answer })
      } else {
        this.send(ws, { type: "pin_waiting", pin })
      }
      return
    }

    this.send(ws, { type: "pin_error", message: "Unknown PIN request" })
  }

  // ------------------------------------------------------------- helpers

  private meta(ws: WebSocket): Attachment | null {
    try {
      return (ws.deserializeAttachment() as Attachment | null) ?? null
    } catch {
      return null
    }
  }

  private listPeers(exclude: string): PeerSummary[] {
    const seen = new Set<string>()
    const peers: PeerSummary[] = []
    for (const ws of this.state.getWebSockets()) {
      const meta = this.meta(ws)
      if (!meta || meta.peerId === exclude || seen.has(meta.peerId)) continue
      seen.add(meta.peerId)
      peers.push({ id: meta.peerId, name: meta.name })
    }
    return peers
  }

  private findByPeer(peerId: string): WebSocket | null {
    for (const ws of this.state.getWebSockets()) {
      if (this.meta(ws)?.peerId === peerId) return ws
    }
    return null
  }

  private broadcast(payload: Record<string, unknown>, exclude: string): void {
    const text = JSON.stringify(payload)
    for (const ws of this.state.getWebSockets()) {
      if (this.meta(ws)?.peerId === exclude) continue
      this.sendRaw(ws, text)
    }
  }

  private send(ws: WebSocket, payload: Record<string, unknown>): void {
    this.sendRaw(ws, JSON.stringify(payload))
  }

  private sendRaw(ws: WebSocket, data: string | ArrayBuffer): void {
    try {
      ws.send(data)
    } catch {
      // socket closed mid-send
    }
  }
}

// ---------------------------------------------------------------- Global stats + admin DO

type Role = "owner" | "operator" | "viewer"

type Admin = {
  username: string
  salt: string
  hash: string
  totpSecret: string
  verified: boolean
  role: Role
  createdAt: number
  version: number
  lastLoginAt?: number
}

type LegacyCred = {
  username: string
  salt: string
  hash: string
  totpSecret: string
  verified: boolean
  createdAt: number
}

type ConnRecord = {
  connId: string
  room: string
  peerId: string
  ip: string
  country: string
  city: string
  ua: string
  connectedAt: number
  lastSeen: number
  disconnectedAt?: number
}

type Totals = { sessions: number; messages: number; bytes: number; day: string }

type Block = { ip: string; reason: string; createdAt: number; expiresAt: number | null; by: string }

type AuditEntry = { at: number; actor: string; action: string; target: string; detail: string }

type Maintenance = { on: boolean; message: string; updatedAt: number; by: string }

/** Whole-service switch used to save free-tier quota. Admin stays reachable. */
type ServiceState = { paused: boolean; message: string; updatedAt: number; by: string }

type Bucket = { sessions: number; msgs: number }

function todayKey(): string {
  return new Date().toISOString().slice(0, 10)
}

const SESSION_COOKIE = "wd_admin"
const SESSION_TTL_MS = 12 * 60 * 60 * 1000
const MAX_AUDIT = 300
const TIMELINE_MINUTES = 60
const TIMELINE_BUCKET_MS = 60_000

function secureFlag(request: Request): string {
  return new URL(request.url).protocol === "https:" ? "; Secure" : ""
}

function publicAdmin(a: Admin): Record<string, unknown> {
  return {
    username: a.username,
    role: a.role,
    verified: a.verified,
    createdAt: a.createdAt,
    lastLoginAt: a.lastLoginAt ?? null,
  }
}

export class GlobalStats implements DurableObject {
  private state: DurableObjectState
  private env: Env
  private online = new Map<string, ConnRecord>()
  private recent: ConnRecord[] = []
  private rooms = new Map<string, number>()
  private totals: Totals = { sessions: 0, messages: 0, bytes: 0, day: todayKey() }
  private admins = new Map<string, Admin>()
  private blocks = new Map<string, Block>()
  private audit: AuditEntry[] = []
  private maint: Maintenance = { on: false, message: "", updatedAt: 0, by: "" }
  private site: ServiceState = { paused: false, message: "", updatedAt: 0, by: "" }
  private timeline = new Map<number, Bucket>()
  private loaded = false
  private signKey = ""
  private rate = new Map<string, { n: number; resetAt: number }>()
  private loginFails = new Map<string, { n: number; resetAt: number }>()

  constructor(state: DurableObjectState, env: Env) {
    this.state = state
    this.env = env
  }

  private async ensureLoaded(): Promise<void> {
    if (this.loaded) return
    this.loaded = true

    const stored = await this.state.storage.get<Totals>("totals")
    if (stored) this.totals = stored
    this.rolloverDay()

    const recent = (await this.state.storage.get<ConnRecord[]>("recent")) ?? []
    const cutoff = Date.now() - CONN_TTL_MS
    this.recent = recent.filter((r) => (r.disconnectedAt ?? r.lastSeen) >= cutoff).slice(0, MAX_RECENT)

    const admins = (await this.state.storage.get<Record<string, Admin>>("admins")) ?? null
    if (admins) {
      for (const [name, admin] of Object.entries(admins)) this.admins.set(name, admin)
    } else {
      const legacy = await this.state.storage.get<LegacyCred>("cred")
      if (legacy) {
        const owner: Admin = {
          username: legacy.username,
          salt: legacy.salt,
          hash: legacy.hash,
          totpSecret: legacy.totpSecret,
          verified: legacy.verified,
          role: "owner",
          createdAt: legacy.createdAt,
          version: 1,
        }
        this.admins.set(owner.username, owner)
        await this.persistAdmins()
        await this.state.storage.delete("cred")
      }
    }

    const blocks = (await this.state.storage.get<Block[]>("blocks")) ?? []
    for (const block of blocks) this.blocks.set(block.ip, block)
    this.audit = (await this.state.storage.get<AuditEntry[]>("audit")) ?? []

    const maint = await this.state.storage.get<Maintenance>("maintenance")
    if (maint) this.maint = maint

    const site = await this.state.storage.get<ServiceState>("site")
    if (site) this.site = site

    const nowBucket = Math.floor(Date.now() / TIMELINE_BUCKET_MS)
    const timeline = (await this.state.storage.get<Record<string, Bucket>>("timeline")) ?? {}
    for (const [key, bucket] of Object.entries(timeline)) {
      const minute = Number(key)
      if (Number.isFinite(minute) && nowBucket - minute < TIMELINE_MINUTES) {
        this.timeline.set(minute, bucket)
      }
    }

    let key = await this.state.storage.get<string>("signKey")
    if (!key) {
      key = bytesToBase64(crypto.getRandomValues(new Uint8Array(32)))
      await this.state.storage.put("signKey", key)
    }
    this.signKey = key
  }

  async fetch(request: Request): Promise<Response> {
    await this.ensureLoaded()
    const url = new URL(request.url)
    const path = url.pathname

    if (path === "/status" && request.method === "GET") {
      return json({
        paused: this.site.paused,
        message: this.site.message || "WiFiDrop is paused. Signalling is off to save quota.",
        maintenance: this.maint.on,
        maintenanceMessage: this.maint.message || "Signalling is paused for maintenance",
      })
    }

    if (path === "/report" && request.method === "POST") {
      const body = (await request.json()) as Record<string, unknown>
      await this.handleReport(body)
      return json({ ok: true })
    }

    if (path === "/rate" && request.method === "POST") {
      const body = (await request.json()) as {
        ip?: string
        kind?: string
        limit?: number
        windowMs?: number
      }
      const now = Date.now()
      const ip = body.ip ?? ""
      const kind = body.kind ?? "x"

      if (kind === "ws") {
        if (this.site.paused) {
          return json({
            allowed: false,
            paused: true,
            message: this.site.message || "WiFiDrop is paused",
          })
        }
        if (this.maint.on) {
          return json({
            allowed: false,
            maintenance: true,
            message: this.maint.message || "Signalling is paused for maintenance",
          })
        }
        const block = this.blocks.get(ip)
        if (block) {
          if (block.expiresAt && now > block.expiresAt) {
            this.blocks.delete(ip)
            void this.persistBlocks()
          } else {
            return json({ allowed: false, blocked: true })
          }
        }
      }

      const key = `${kind}:${ip}`
      const limit = body.limit ?? 30
      const windowMs = body.windowMs ?? 60_000
      if (this.rate.size > 5000) {
        for (const [k, v] of this.rate) {
          if (now > v.resetAt) this.rate.delete(k)
        }
      }
      const entry = this.rate.get(key)
      if (!entry || now > entry.resetAt) {
        this.rate.set(key, { n: 1, resetAt: now + windowMs })
        return json({ allowed: true })
      }
      entry.n += 1
      return json({ allowed: entry.n <= limit })
    }

    if (path === "/admin/me" && request.method === "GET") {
      const admin = await this.auth(request)
      const verified = [...this.admins.values()].filter((a) => a.verified).length
      return json({
        configured: verified > 0,
        pending: this.admins.size > 0 && verified === 0,
        authed: Boolean(admin),
        username: admin?.username ?? null,
        role: admin?.role ?? null,
        setupTokenRequired: Boolean(this.env.ADMIN_SETUP_TOKEN),
      })
    }

    if (path === "/admin/setup" && request.method === "POST") {
      const hasVerified = [...this.admins.values()].some((a) => a.verified)
      if (hasVerified) return json({ error: "Admin already configured" }, 409)
      // A pending (unverified) setup may be restarted with the setup key.
      this.admins.clear()
      const required = this.env.ADMIN_SETUP_TOKEN ?? ""
      const body = (await request.json()) as {
        username?: string
        password?: string
        setupToken?: string
      }
      if (required && !constantTimeEqual(body.setupToken ?? "", required)) {
        return json({ error: "Invalid setup key" }, 403)
      }
      const username = this.cleanUsername(body.username)
      const password = body.password ?? ""
      if (!username) return json({ error: "Username must be 3-32 letters, digits, . _ or -" }, 400)
      if (password.length < 10) {
        return json({ error: "Password must be at least 10 characters" }, 400)
      }
      const salt = bytesToBase64(crypto.getRandomValues(new Uint8Array(16)))
      const hash = await pbkdf2(password, salt, 100_000)
      const totpSecret = base32Encode(crypto.getRandomValues(new Uint8Array(20)))
      const owner: Admin = {
        username,
        salt,
        hash,
        totpSecret,
        verified: false,
        role: "owner",
        createdAt: Date.now(),
        version: 1,
      }
      this.admins.set(username, owner)
      await this.persistAdmins()
      await this.recordAudit(username, "setup", username, "owner account created")
      return json({
        secret: totpSecret,
        otpauth: `otpauth://totp/WiFiDrop:${encodeURIComponent(username)}?secret=${totpSecret}&issuer=WiFiDrop`,
      })
    }

    if (path === "/admin/verify" && request.method === "POST") {
      const pending = [...this.admins.values()].find((a) => !a.verified)
      if (!pending) return json({ error: "Nothing to verify" }, 400)
      const body = (await request.json()) as { code?: string }
      if (!(await verifyTotp(pending.totpSecret, body.code ?? ""))) {
        return json({ error: "Invalid authenticator code" }, 401)
      }
      pending.verified = true
      pending.lastLoginAt = Date.now()
      await this.persistAdmins()
      const res = json({ ok: true })
      return this.withSession(pending, res, request)
    }

    if (path === "/admin/login" && request.method === "POST") {
      const now = Date.now()
      const ip = request.headers.get("x-wd-ip") ?? "unknown"
      const body = (await request.json()) as {
        username?: string
        password?: string
        code?: string
      }
      const username = this.cleanUsername(body.username)
      const failKey = `${ip}:${username}`
      const fail = this.loginFails.get(failKey)
      if (fail && fail.n >= 5 && now < fail.resetAt) {
        return json({ error: "Too many attempts - try again in a few minutes" }, 429)
      }
      const admin = username ? this.admins.get(username) : undefined
      if (!admin?.verified) return json({ error: "Invalid username, password or code" }, 401)
      const pwOk = constantTimeEqual(
        await pbkdf2(body.password ?? "", admin.salt, 100_000),
        admin.hash,
      )
      const codeOk = pwOk && (await verifyTotp(admin.totpSecret, body.code ?? ""))
      if (!pwOk || !codeOk) {
        if (fail && now < fail.resetAt) fail.n += 1
        else this.loginFails.set(failKey, { n: 1, resetAt: now + 10 * 60 * 1000 })
        return json({ error: "Invalid username, password or code" }, 401)
      }
      this.loginFails.delete(failKey)
      admin.lastLoginAt = now
      await this.persistAdmins()
      return this.withSession(admin, json({ ok: true }), request)
    }

    if (path === "/admin/logout" && request.method === "POST") {
      return json({ ok: true }, 200, {
        "set-cookie": `${SESSION_COOKIE}=; HttpOnly${secureFlag(request)}; SameSite=Strict; Path=/admin; Max-Age=0`,
      })
    }

    if (path === "/admin/stats" && request.method === "GET") {
      const admin = await this.auth(request)
      if (!admin) return json({ error: "Unauthorized" }, 401)
      return json(this.snapshot(admin))
    }

    if (path === "/admin/action" && request.method === "POST") {
      const admin = await this.auth(request)
      if (!admin) return json({ error: "Unauthorized" }, 401)
      const body = (await request.json()) as Record<string, unknown>
      return this.handleAction(admin, body)
    }

    if (path === "/admin/users" && request.method === "GET") {
      const admin = await this.auth(request)
      if (!admin) return json({ error: "Unauthorized" }, 401)
      if (admin.role !== "owner") return json({ error: "Owner role required" }, 403)
      return json({ users: [...this.admins.values()].map(publicAdmin) })
    }

    if (path === "/admin/users" && request.method === "POST") {
      const admin = await this.auth(request)
      if (!admin) return json({ error: "Unauthorized" }, 401)
      if (admin.role !== "owner") return json({ error: "Owner role required" }, 403)
      const body = (await request.json()) as Record<string, unknown>
      return this.handleUsers(admin, body)
    }

    if (path === "/admin/account" && request.method === "POST") {
      const admin = await this.auth(request)
      if (!admin) return json({ error: "Unauthorized" }, 401)
      const body = (await request.json()) as Record<string, unknown>
      return this.handleAccount(admin, body, request)
    }

    if (path === "/admin/recover" && request.method === "POST") {
      // Break-glass recovery: requires the operator setup key, never a session.
      // It wipes credentials and observations, then leaves setup to be redone.
      const required = this.env.ADMIN_SETUP_TOKEN ?? ""
      if (!required) return json({ error: "Recovery is disabled" }, 403)
      const body = (await request.json()) as { setupToken?: string }
      if (!constantTimeEqual(body.setupToken ?? "", required)) {
        return json({ error: "Invalid setup key" }, 403)
      }
      this.admins.clear()
      this.blocks.clear()
      this.audit = []
      this.maint = { on: false, message: "", updatedAt: 0, by: "" }
      this.site = { paused: false, message: "", updatedAt: 0, by: "" }
      this.timeline.clear()
      this.resetObservations()
      await Promise.all([
        this.state.storage.delete("admins"),
        this.state.storage.delete("blocks"),
        this.state.storage.delete("audit"),
        this.state.storage.delete("maintenance"),
        this.state.storage.delete("site"),
        this.state.storage.delete("timeline"),
        this.state.storage.delete("recent"),
        this.state.storage.delete("cred"),
      ])
      await this.persistTotals()
      return json({ ok: true }, 200, {
        "set-cookie": `${SESSION_COOKIE}=; HttpOnly${secureFlag(request)}; SameSite=Strict; Path=/admin; Max-Age=0`,
      })
    }

    if (path === "/admin/reset" && request.method === "POST") {
      const admin = await this.auth(request)
      if (!admin) return json({ error: "Unauthorized" }, 401)
      if (admin.role !== "owner") return json({ error: "Owner role required" }, 403)
      const body = (await request.json()) as { password?: string; code?: string }
      if (!(await this.checkProof(admin, body.password, body.code))) {
        return json({ error: "Invalid password or authenticator code" }, 401)
      }
      this.admins.clear()
      this.blocks.clear()
      this.audit = []
      this.maint = { on: false, message: "", updatedAt: 0, by: "" }
      this.site = { paused: false, message: "", updatedAt: 0, by: "" }
      this.timeline.clear()
      this.resetObservations()
      await Promise.all([
        this.state.storage.delete("admins"),
        this.state.storage.delete("blocks"),
        this.state.storage.delete("audit"),
        this.state.storage.delete("maintenance"),
        this.state.storage.delete("site"),
        this.state.storage.delete("timeline"),
        this.state.storage.delete("recent"),
      ])
      return json({ ok: true }, 200, {
        "set-cookie": `${SESSION_COOKIE}=; HttpOnly${secureFlag(request)}; SameSite=Strict; Path=/admin; Max-Age=0`,
      })
    }

    return json({ error: "Not found" }, 404)
  }

  // ------------------------------------------------------------- auth helpers

  private cleanUsername(raw: unknown): string {
    return String(raw ?? "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_.-]/g, "")
      .slice(0, 32)
  }

  private async auth(request: Request): Promise<Admin | null> {
    const token = parseCookies(request)[SESSION_COOKIE]
    if (!token) return null
    const parts = token.split(".")
    if (parts.length !== 5) return null
    const [expRaw, nonce, userRaw, verRaw, sig] = parts
    const exp = Number(expRaw)
    if (!Number.isFinite(exp) || exp < Date.now()) return null
    const expected = await hmacBase64Url(this.signKey, `${expRaw}.${nonce}.${userRaw}.${verRaw}`)
    if (!constantTimeEqual(expected, sig)) return null
    let username = ""
    try {
      username = new TextDecoder().decode(base64ToBytes(userRaw))
    } catch {
      return null
    }
    const admin = this.admins.get(username)
    if (!admin?.verified) return null
    if (Number(verRaw) !== admin.version) return null
    return admin
  }

  private async withSession(admin: Admin, res: Response, request?: Request): Promise<Response> {
    const exp = Date.now() + SESSION_TTL_MS
    const nonce = bytesToBase64Url(crypto.getRandomValues(new Uint8Array(12)))
    const user = bytesToBase64Url(new TextEncoder().encode(admin.username))
    const ver = String(admin.version)
    const sig = await hmacBase64Url(this.signKey, `${exp}.${nonce}.${user}.${ver}`)
    const token = `${exp}.${nonce}.${user}.${ver}.${sig}`
    const secure = request ? secureFlag(request) : "; Secure"
    const headers = new Headers(res.headers)
    headers.set(
      "set-cookie",
      `${SESSION_COOKIE}=${token}; HttpOnly${secure}; SameSite=Strict; Path=/admin; Max-Age=${Math.floor(
        SESSION_TTL_MS / 1000,
      )}`,
    )
    return new Response(res.body, { status: res.status, headers })
  }

  private async checkProof(admin: Admin, password?: unknown, code?: unknown): Promise<boolean> {
    const pwOk = constantTimeEqual(
      await pbkdf2(String(password ?? ""), admin.salt, 100_000),
      admin.hash,
    )
    if (!pwOk) return false
    return verifyTotp(admin.totpSecret, String(code ?? ""))
  }

  // ------------------------------------------------------------- actions

  private async handleAction(admin: Admin, body: Record<string, unknown>): Promise<Response> {
    const action = String(body.action ?? "")
    const moderator = admin.role === "owner" || admin.role === "operator"

    if (action === "kick") {
      if (!moderator) return json({ error: "Not allowed" }, 403)
      const room = sanitizeRoom(String(body.room ?? ""))
      const peerId = sanitizePeer(String(body.peerId ?? ""))
      const kicked = await this.kick(room, peerId)
      await this.recordAudit(
        admin.username,
        "kick",
        peerId ? `${room}/${peerId}` : room,
        `${kicked} connection(s) closed`,
      )
      return json({ ok: true, kicked })
    }

    if (action === "block") {
      if (!moderator) return json({ error: "Not allowed" }, 403)
      const ip = String(body.ip ?? "").trim().slice(0, 64)
      if (!/^[0-9a-fA-F:.]+$/.test(ip)) return json({ error: "Invalid IP address" }, 400)
      const hours = Math.max(0, Math.min(Number(body.hours ?? 24) || 0, 24 * 30))
      const reason = String(body.reason ?? "").slice(0, 120) || "Blocked by admin"
      const block: Block = {
        ip,
        reason,
        createdAt: Date.now(),
        expiresAt: hours > 0 ? Date.now() + hours * 3_600_000 : null,
        by: admin.username,
      }
      this.blocks.set(ip, block)
      await this.persistBlocks()
      await this.recordAudit(
        admin.username,
        "block",
        ip,
        hours > 0 ? `for ${hours}h - ${reason}` : `permanent - ${reason}`,
      )
      return json({ ok: true })
    }

    if (action === "unblock") {
      if (!moderator) return json({ error: "Not allowed" }, 403)
      const ip = String(body.ip ?? "").trim().slice(0, 64)
      this.blocks.delete(ip)
      await this.persistBlocks()
      await this.recordAudit(admin.username, "unblock", ip, "")
      return json({ ok: true })
    }

    if (action === "clear") {
      if (admin.role !== "owner") return json({ error: "Owner role required" }, 403)
      this.timeline.clear()
      this.resetObservations()
      try {
        await Promise.all([
          this.state.storage.put("recent", []),
          this.state.storage.delete("timeline"),
          this.persistTotals(),
        ])
      } catch {
        // non-fatal
      }
      await this.recordAudit(admin.username, "clear_data", "observations", "")
      return json({ ok: true })
    }

    if (action === "site") {
      if (admin.role !== "owner") return json({ error: "Owner role required" }, 403)
      const paused = Boolean(body.paused)
      const message = String(body.message ?? "").slice(0, 200)
      this.site = { paused, message, updatedAt: Date.now(), by: admin.username }
      await this.state.storage.put("site", this.site)
      await this.recordAudit(admin.username, "site_switch", paused ? "paused" : "live", message)
      return json({ ok: true, site: this.site })
    }

    if (action === "maintenance") {
      if (admin.role !== "owner") return json({ error: "Owner role required" }, 403)
      const on = Boolean(body.on)
      const message = String(body.message ?? "").slice(0, 200)
      this.maint = { on, message, updatedAt: Date.now(), by: admin.username }
      await this.state.storage.put("maintenance", this.maint)
      await this.recordAudit(admin.username, "maintenance", on ? "on" : "off", message)
      return json({ ok: true, maintenance: this.maint })
    }

    return json({ error: "Unknown action" }, 400)
  }

  private async kick(room: string, peerId: string): Promise<number> {
    try {
      const id = this.env.HUB.idFromName(room)
      const res = await this.env.HUB.get(id).fetch("https://hub.internal/kick", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ peerId }),
      })
      const data = (await res.json()) as { kicked?: number }
      return Number(data.kicked ?? 0) || 0
    } catch {
      return 0
    }
  }

  private async handleUsers(admin: Admin, body: Record<string, unknown>): Promise<Response> {
    const action = String(body.action ?? "")
    const users = [...this.admins.values()]
    const owners = users.filter((u) => u.role === "owner").length

    if (action === "create") {
      const username = this.cleanUsername(body.username)
      if (!username) return json({ error: "Invalid username" }, 400)
      if (this.admins.has(username)) return json({ error: "Username already exists" }, 409)
      const password = String(body.password ?? "")
      if (password.length < 10) {
        return json({ error: "Password must be at least 10 characters" }, 400)
      }
      const role = (String(body.role ?? "viewer") as Role) || "viewer"
      if (!["owner", "operator", "viewer"].includes(role)) {
        return json({ error: "Invalid role" }, 400)
      }
      const salt = bytesToBase64(crypto.getRandomValues(new Uint8Array(16)))
      const hash = await pbkdf2(password, salt, 100_000)
      const totpSecret = base32Encode(crypto.getRandomValues(new Uint8Array(20)))
      const created: Admin = {
        username,
        salt,
        hash,
        totpSecret,
        verified: true,
        role,
        createdAt: Date.now(),
        version: 1,
      }
      this.admins.set(username, created)
      await this.persistAdmins()
      await this.recordAudit(admin.username, "admin_create", username, role)
      return json({
        ok: true,
        secret: totpSecret,
        otpauth: `otpauth://totp/WiFiDrop:${encodeURIComponent(username)}?secret=${totpSecret}&issuer=WiFiDrop`,
      })
    }

    if (action === "delete") {
      const username = this.cleanUsername(body.username)
      const target = this.admins.get(username)
      if (!target) return json({ error: "Unknown admin" }, 404)
      if (target.username === admin.username) return json({ error: "Cannot delete yourself" }, 400)
      if (target.role === "owner" && owners <= 1) {
        return json({ error: "Cannot remove the last owner" }, 400)
      }
      this.admins.delete(username)
      await this.persistAdmins()
      await this.recordAudit(admin.username, "admin_delete", username, target.role)
      return json({ ok: true })
    }

    if (action === "role") {
      const username = this.cleanUsername(body.username)
      const target = this.admins.get(username)
      if (!target) return json({ error: "Unknown admin" }, 404)
      const role = String(body.role ?? "") as Role
      if (!["owner", "operator", "viewer"].includes(role)) {
        return json({ error: "Invalid role" }, 400)
      }
      if (target.role === "owner" && role !== "owner" && owners <= 1) {
        return json({ error: "Cannot demote the last owner" }, 400)
      }
      target.role = role
      target.version += 1
      await this.persistAdmins()
      await this.recordAudit(admin.username, "admin_role", username, role)
      return json({ ok: true })
    }

    return json({ error: "Unknown action" }, 400)
  }

  private async handleAccount(admin: Admin, body: Record<string, unknown>, request: Request): Promise<Response> {
    const action = String(body.action ?? "")
    if (!(await this.checkProof(admin, body.currentPassword, body.code))) {
      return json({ error: "Invalid current password or code" }, 401)
    }

    if (action === "password") {
      const next = String(body.newPassword ?? "")
      if (next.length < 10) return json({ error: "New password must be at least 10 characters" }, 400)
      admin.salt = bytesToBase64(crypto.getRandomValues(new Uint8Array(16)))
      admin.hash = await pbkdf2(next, admin.salt, 100_000)
      admin.version += 1
      await this.persistAdmins()
      await this.recordAudit(admin.username, "password_change", admin.username, "")
      return this.withSession(admin, json({ ok: true }), request)
    }

    if (action === "totp") {
      admin.totpSecret = base32Encode(crypto.getRandomValues(new Uint8Array(20)))
      admin.version += 1
      await this.persistAdmins()
      await this.recordAudit(admin.username, "totp_rotate", admin.username, "")
      const res = json({
        ok: true,
        secret: admin.totpSecret,
        otpauth: `otpauth://totp/WiFiDrop:${encodeURIComponent(admin.username)}?secret=${admin.totpSecret}&issuer=WiFiDrop`,
      })
      return this.withSession(admin, res, request)
    }

    return json({ error: "Unknown action" }, 400)
  }

  private async persistAdmins(): Promise<void> {
    try {
      await this.state.storage.put("admins", Object.fromEntries(this.admins))
    } catch {
      // non-fatal
    }
  }

  private async persistBlocks(): Promise<void> {
    try {
      await this.state.storage.put("blocks", [...this.blocks.values()])
    } catch {
      // non-fatal
    }
  }

  private async recordAudit(
    actor: string,
    action: string,
    target: string,
    detail: string,
  ): Promise<void> {
    this.audit.unshift({ at: Date.now(), actor, action, target, detail })
    if (this.audit.length > MAX_AUDIT) this.audit.length = MAX_AUDIT
    try {
      await this.state.storage.put("audit", this.audit)
    } catch {
      // non-fatal
    }
  }

  private resetObservations(): void {
    this.online.clear()
    this.recent = []
    this.rooms.clear()
    this.rate.clear()
    this.loginFails.clear()
    this.totals = { sessions: 0, messages: 0, bytes: 0, day: todayKey() }
  }

  // ------------------------------------------------------------- stats

  private async handleReport(body: Record<string, unknown>): Promise<void> {
    const op = String(body.op ?? "")
    const now = Date.now()
    this.rolloverDay()

    if (op === "join") {
      const connId = String(body.connId ?? "")
      if (!connId) return
      const record: ConnRecord = {
        connId,
        room: String(body.room ?? ""),
        peerId: String(body.peerId ?? ""),
        ip: String(body.ip ?? ""),
        country: String(body.country ?? ""),
        city: String(body.city ?? ""),
        ua: String(body.ua ?? ""),
        connectedAt: now,
        lastSeen: now,
      }
      this.online.set(connId, record)
      this.rooms.set(record.room, (this.rooms.get(record.room) ?? 0) + 1)
      this.totals.sessions += 1
      this.bumpTimeline(now, 1, 0)
      await this.persistTotals()
      await this.persistTimeline()
      return
    }

    if (op === "activity") {
      const connId = String(body.connId ?? "")
      const record = this.online.get(connId)
      if (record) record.lastSeen = now
      const msgs = Number(body.msgs ?? 0) || 0
      this.totals.messages += msgs
      this.totals.bytes += Number(body.bytes ?? 0) || 0
      if (msgs) this.bumpTimeline(now, 0, msgs)
      return
    }

    if (op === "leave") {
      const connId = String(body.connId ?? "")
      const record = this.online.get(connId)
      if (record) {
        record.disconnectedAt = now
        this.online.delete(connId)
        const count = (this.rooms.get(record.room) ?? 1) - 1
        if (count <= 0) this.rooms.delete(record.room)
        else this.rooms.set(record.room, count)
        this.recent.unshift(record)
        if (this.recent.length > MAX_RECENT) this.recent.length = MAX_RECENT
        try {
          await this.state.storage.put("recent", this.recent)
        } catch {
          // non-fatal
        }
      }
      const msgs = Number(body.msgs ?? 0) || 0
      this.totals.messages += msgs
      this.totals.bytes += Number(body.bytes ?? 0) || 0
      if (msgs) this.bumpTimeline(now, 0, msgs)
      await this.persistTotals()
    }
  }

  private bumpTimeline(now: number, sessions: number, msgs: number): void {
    const minute = Math.floor(now / TIMELINE_BUCKET_MS)
    const bucket = this.timeline.get(minute) ?? { sessions: 0, msgs: 0 }
    bucket.sessions += sessions
    bucket.msgs += msgs
    this.timeline.set(minute, bucket)
    for (const key of this.timeline.keys()) {
      if (minute - key >= TIMELINE_MINUTES) this.timeline.delete(key)
    }
  }

  private async persistTimeline(): Promise<void> {
    try {
      await this.state.storage.put("timeline", Object.fromEntries(this.timeline))
    } catch {
      // non-fatal
    }
  }

  private async persistTotals(): Promise<void> {
    try {
      await this.state.storage.put("totals", this.totals)
    } catch {
      // non-fatal
    }
  }

  private rolloverDay(): void {
    const day = todayKey()
    if (this.totals.day !== day) {
      this.totals = { sessions: 0, messages: 0, bytes: 0, day }
    }
  }

  private snapshot(admin: Admin): Record<string, unknown> {
    const now = Date.now()
    this.recent = this.recent.filter((r) => now - (r.disconnectedAt ?? r.lastSeen) < CONN_TTL_MS)
    const live = [...this.online.values()]
    const connections = [...live, ...this.recent]
      .sort((a, b) => b.connectedAt - a.connectedAt)
      .slice(0, 100)
      .map((r) => ({
        connId: r.connId,
        room: r.room,
        peerId: r.peerId,
        ip: r.ip,
        country: r.country,
        city: r.city,
        ua: r.ua,
        connectedAt: r.connectedAt,
        lastSeen: r.lastSeen,
        online: this.online.has(r.connId),
      }))

    const grouped = new Map<string, ConnRecord[]>()
    for (const record of live) {
      const list = grouped.get(record.room) ?? []
      list.push(record)
      grouped.set(record.room, list)
    }
    const rooms = [...grouped.entries()]
      .map(([room, peers]) => ({
        room,
        online: peers.length,
        countries: [...new Set(peers.map((p) => p.country).filter(Boolean))],
        peers: peers.map((p) => ({
          peerId: p.peerId,
          ip: p.ip,
          country: p.country,
          city: p.city,
          ua: p.ua,
          connectedAt: p.connectedAt,
        })),
      }))
      .sort((a, b) => b.online - a.online)

    const since = Math.floor(now / TIMELINE_BUCKET_MS) - 29
    const timeline: { t: number; sessions: number; msgs: number }[] = []
    for (let minute = since; minute <= since + 29; minute += 1) {
      const bucket = this.timeline.get(minute)
      timeline.push({
        t: minute * TIMELINE_BUCKET_MS,
        sessions: bucket?.sessions ?? 0,
        msgs: bucket?.msgs ?? 0,
      })
    }

    const blocks = [...this.blocks.values()]
      .filter((b) => !b.expiresAt || b.expiresAt > now)
      .sort((a, b) => b.createdAt - a.createdAt)

    const payload: Record<string, unknown> = {
      onlineNow: this.online.size,
      sessionsToday: this.totals.sessions,
      roomsActive: this.rooms.size,
      messagesToday: this.totals.messages,
      bytesRelayed: this.totals.bytes,
      connections,
      rooms,
      timeline,
      maintenance: this.maint,
      site: this.site,
      blocks,
      me: { username: admin.username, role: admin.role },
      generatedAt: now,
    }

    if (admin.role !== "viewer") payload.audit = this.audit.slice(0, 100)
    if (admin.role === "owner") payload.admins = [...this.admins.values()].map(publicAdmin)

    return payload
  }
}