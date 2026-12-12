import { useSyncExternalStore } from "react"
import { Sha256 } from "./sha256"
import { DirectLink, unpackCode } from "./direct"
import { backendLabel, backendWs, currentRoom, fetchStatus, setRoom as persistRoom } from "./backend"

export type TransferStatus =
  | "pending"
  | "active"
  | "paused"
  | "verifying"
  | "completed"
  | "cancelled"
  | "rejected"
  | "error"

export type TransferDirection = "send" | "receive"

export type Transfer = {
  id: string
  filename: string
  size: number
  direction: TransferDirection
  peerId: string
  peerName: string
  transferred: number
  status: TransferStatus
  startedAt: number
  finishedAt?: number
  sha256?: string
  localSha?: string
  verified?: boolean
  error?: string
}

export type Peer = { id: string; name: string; transport?: "server" | "direct" }

export type SharedText = {
  id: string
  text: string
  direction: "sent" | "received"
  peerId: string
  peerName: string
  at: number
}

export type Settings = {
  deviceName: string
  autoAccept: boolean
  /** When true, file bytes and text are only sent over WebRTC, never the relay. */
  p2pOnly: boolean
}

export type PairingMode =
  | "idle"
  | "invite"
  | "answer"
  | "connecting"
  | "connected"
  | "waiting"
  | "joining"

export type PairingState = {
  mode: PairingMode
  code: string
  error: string
  pin?: string
}

type State = {
  connected: boolean
  /** True when the owner paused the relay (quota saver). Admin panel stays up. */
  paused: boolean
  pausedMessage: string
  selfId: string
  /** Private room code; devices only see peers in the same room. */
  room: string
  peers: Peer[]
  transfers: Transfer[]
  history: Transfer[]
  sharedTexts: SharedText[]
  settings: Settings
  pairing: PairingState
  error: string
}

type RecvBuffer = {
  parts: ArrayBuffer[]
  received: number
  size: number
  filename: string
  peerId: string
  hasher: Sha256
  /** When set, chunks are written straight to disk instead of held in memory. */
  writer?: FileSystemWritableFileStream
  writeChain: Promise<void>
}

const LS_ID = "wifidrop.peerId"
const LS_NAME = "wifidrop.deviceName"
const LS_AUTO = "wifidrop.autoAccept"
const LS_P2P = "wifidrop.p2pOnly"
const LS_HISTORY = "wifidrop.history"
const LS_TEXTS = "wifidrop.texts"
const TEXT_LIMIT = 50

const CHUNK_SIZE = 256 * 1024
const HIGH_WATER = 16 * 1024 * 1024
const HISTORY_LIMIT = 100

type SaveFilePicker = (options?: {
  suggestedName?: string
  types?: { description: string; accept: Record<string, string[]> }[]
}) => Promise<{ createWritable: () => Promise<FileSystemWritableFileStream> }>

function getSavePicker(): SaveFilePicker | null {
  const picker = (window as unknown as { showSaveFilePicker?: SaveFilePicker }).showSaveFilePicker
  return typeof picker === "function" ? picker : null
}

function digestToHex(digest: Uint8Array): string {
  let hex = ""
  for (let i = 0; i < digest.length; i += 1) hex += digest[i].toString(16).padStart(2, "0")
  return hex
}

function loadString(key: string): string {
  try {
    return localStorage.getItem(key) ?? ""
  } catch {
    return ""
  }
}

function loadBool(key: string): boolean {
  return loadString(key) === "true"
}

function loadHistory(): Transfer[] {
  try {
    const raw = localStorage.getItem(LS_HISTORY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as Transfer[]) : []
  } catch {
    return []
  }
}

function persistHistory(history: Transfer[]): void {
  try {
    localStorage.setItem(LS_HISTORY, JSON.stringify(history.slice(0, HISTORY_LIMIT)))
  } catch {
    // storage full or unavailable
  }
}

function loadTexts(): SharedText[] {
  try {
    const raw = localStorage.getItem(LS_TEXTS)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as SharedText[]) : []
  } catch {
    return []
  }
}

function persistTexts(texts: SharedText[]): void {
  try {
    localStorage.setItem(LS_TEXTS, JSON.stringify(texts.slice(0, TEXT_LIMIT)))
  } catch {
    // storage full or unavailable
  }
}

function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
}

function randomPin(): string {
  return Math.floor(100000 + Math.random() * 900000).toString()
}

function defaultName(): string {
  const ua = navigator.userAgent
  let kind = "Device"
  if (/android/i.test(ua)) kind = "Android"
  else if (/iphone|ipad|ipod/i.test(ua)) kind = "iPhone"
  else if (/windows|macintosh|linux/i.test(ua)) kind = "PC"
  const tag = Math.floor(Math.random() * 0xffff)
    .toString(16)
    .toUpperCase()
    .padStart(4, "0")
  return `${kind}-${tag}`
}

const TERMINAL: TransferStatus[] = ["completed", "cancelled", "rejected", "error"]

function isTerminal(status: TransferStatus): boolean {
  return TERMINAL.indexOf(status) !== -1
}

class WiFiDropStore {
  private state: State
  private listeners = new Set<() => void>()
  private ws: WebSocket | null = null
  private pendingFiles = new Map<string, File>()
  private recv = new Map<string, RecvBuffer>()
  private sendChain: Promise<void> = Promise.resolve()
  private reconnectTimer: number | null = null
  private notifyTimer: number | null = null
  private manuallyClosed = false

  private links = new Map<string, DirectLink>()
  private linkKeys = new Map<DirectLink, string>()
  private linkNames = new Map<string, string>()
  private pendingLink: DirectLink | null = null
  private pinPollTimer: number | null = null
  private pinForPoll = ""

  constructor() {
    let selfId = loadString(LS_ID)
    if (!selfId) {
      selfId = uid()
      try {
        localStorage.setItem(LS_ID, selfId)
      } catch {
        // ignore
      }
    }
    const savedName = loadString(LS_NAME)
    const deviceName = savedName || defaultName()
    if (!savedName) {
      try {
        localStorage.setItem(LS_NAME, deviceName)
      } catch {
        // ignore
      }
    }
    this.state = {
      connected: false,
      paused: false,
      pausedMessage: "",
      selfId,
      room: currentRoom(),
      peers: [],
      transfers: [],
      history: loadHistory(),
      sharedTexts: loadTexts(),
      settings: {
        deviceName,
        autoAccept: loadBool(LS_AUTO),
        // Default to strict privacy: file bytes only travel peer-to-peer.
        p2pOnly: loadString(LS_P2P) === "" ? true : loadBool(LS_P2P),
      },
      pairing: { mode: "idle", code: "", error: "", pin: "" },
      error: "",
    }
  }

  getSnapshot = (): State => this.state

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  get selfAddress(): string {
    return window.location.hostname
  }

  // ---------------------------------------------------------------- server mode

  connect = (): void => {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return
    }
    this.manuallyClosed = false
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }

    const url = backendWs(
      `/ws?peer=${encodeURIComponent(this.state.selfId)}&name=${encodeURIComponent(
        this.state.settings.deviceName,
      )}&room=${encodeURIComponent(this.state.room)}`,
    )

    let socket: WebSocket
    try {
      socket = new WebSocket(url)
    } catch {
      this.set({ connected: false, error: `Could not open ${url}` })
      this.scheduleReconnect()
      return
    }

    socket.binaryType = "arraybuffer"
    this.ws = socket

    socket.onopen = () => {
      this.set({ connected: true, error: "" })
    }

    socket.onclose = (event) => {
      if (this.ws === socket) {
        this.ws = null
        this.set({
          connected: false,
          peers: this.state.peers.filter((p) => p.transport === "direct"),
        })
        // 4000 = replaced by this device's newer connection, 4001 = removed by
        // an admin. Reconnecting would immediately create a duplicate.
        if (event.code === 4000 || event.code === 4001) return
        if (!this.manuallyClosed) this.scheduleReconnect()
      }
    }

    socket.onerror = () => {
      // Never scare the user with a backend error while a direct peer link is
      // already working, or while the owner has paused the relay.
      if (this.state.paused) return
      if (this.state.peers.some((p) => p.transport === "direct")) return
      this.set({ error: `Backend unreachable at ${backendLabel()}` })
    }

    socket.onmessage = (event) => {
      if (typeof event.data === "string") {
        this.onControl(event.data)
      } else if (event.data instanceof ArrayBuffer) {
        this.onBinary(event.data)
      }
    }
  }

  disconnect = (): void => {
    this.manuallyClosed = true
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
    const socket = this.ws
    this.ws = null
    socket?.close()
    this.set({
      connected: false,
      peers: this.state.peers.filter((p) => p.transport === "direct"),
    })
  }

  // ---------------------------------------------------------------- rooms

  /** Switch to a room and reconnect so presence is scoped to it. */
  setRoom = (raw: string): void => {
    const room = persistRoom(raw)
    if (room === this.state.room) return
    this.state = { ...this.state, room, peers: [] }
    this.notify()
    this.disconnect()
    this.connect()
  }

  // ---------------------------------------------------------------- settings

  setDeviceName = (name: string): void => {
    const clean = name.trim() || defaultName()
    try {
      localStorage.setItem(LS_NAME, clean)
    } catch {
      // ignore
    }
    this.state = { ...this.state, settings: { ...this.state.settings, deviceName: clean } }
    this.notify()
    this.disconnect()
    this.connect()
  }

  setAutoAccept = (value: boolean): void => {
    try {
      localStorage.setItem(LS_AUTO, String(value))
    } catch {
      // ignore
    }
    this.state = { ...this.state, settings: { ...this.state.settings, autoAccept: value } }
    this.notify()
  }

  setP2POnly = (value: boolean): void => {
    try {
      localStorage.setItem(LS_P2P, String(value))
    } catch {
      // ignore
    }
    this.state = { ...this.state, settings: { ...this.state.settings, p2pOnly: value } }
    this.notify()
  }

  clearError = (): void => this.set({ error: "" })

  clearHistory = (): void => {
    this.set({ history: [] })
    persistHistory([])
  }

  removeHistory = (id: string): void => {
    const history = this.state.history.filter((t) => t.id !== id)
    this.set({ history })
    persistHistory(history)
  }

  /** Share clipboard-style text with a peer (or several). */
  sendText = (text: string, peerIds: string | string[]): void => {
    const clean = text.trim()
    if (!clean) return
    const ids = (Array.isArray(peerIds) ? peerIds : [peerIds]).filter((id) => {
      if (!id) return false
      if (this.state.settings.p2pOnly && !id.startsWith("direct:")) return false
      return true
    })
    if (!ids.length) {
      this.set({
        error:
          "Peer-to-peer only is on: pair with this device first (Nearby devices → 6-digit code). Text never touches the relay.",
      })
      return
    }
    for (const peerId of ids) {
      if (!peerId) continue
      const peer = this.state.peers.find((p) => p.id === peerId)
      this.sendToPeer(peerId, { type: "text_share", text: clean })
      this.addSharedText({
        id: uid(),
        text: clean,
        direction: "sent",
        peerId,
        peerName: peer?.name ?? "Peer",
        at: Date.now(),
      })
    }
  }

  removeSharedText = (id: string): void => {
    const sharedTexts = this.state.sharedTexts.filter((t) => t.id !== id)
    this.set({ sharedTexts })
    persistTexts(sharedTexts)
  }

  clearSharedTexts = (): void => {
    this.set({ sharedTexts: [] })
    persistTexts([])
  }

  private addSharedText(item: SharedText): void {
    const sharedTexts = [item, ...this.state.sharedTexts].slice(0, TEXT_LIMIT)
    this.set({ sharedTexts })
    persistTexts(sharedTexts)
  }

  removePeer = (peerId: string): void => {
    const link = this.links.get(peerId)
    if (link) {
      this.dropLink(link, "Disconnected")
      return
    }
    this.set({ peers: this.state.peers.filter((p) => p.id !== peerId) })
  }

  resetIdentity = (): void => {
    const id = uid()
    try {
      localStorage.setItem(LS_ID, id)
    } catch {
      // ignore
    }
    this.state = { ...this.state, selfId: id }
    this.notify()
    this.disconnect()
    this.connect()
  }

  // ---------------------------------------------------------------- direct mode

  createInvite = async (): Promise<void> => {
    this.cancelPairing()
    const link = this.makeLink()
    this.pendingLink = link
    const pin = Math.floor(100000 + Math.random() * 900000).toString()
    this.setPairing({ mode: "connecting", code: "", error: "", pin })
    try {
      const packed = await link.createOffer(pin)
      this.setPairing({ mode: "invite", code: packed, error: "", pin })
    } catch {
      this.setPairing({ mode: "idle", code: "", error: "Could not create an invite on this browser", pin: "" })
    }
  }

  joinWithInvite = async (offer: string): Promise<void> => {
    const trimmed = offer.trim()
    if (!trimmed) {
      this.setPairing({ mode: "idle", code: "", error: "Paste the invite code first", pin: "" })
      return
    }
    this.cancelPairing()
    const link = this.makeLink()
    this.pendingLink = link
    const { pin } = unpackCode(trimmed)
    this.setPairing({ mode: "connecting", code: "", error: "", pin })
    try {
      const answer = await link.acceptOffer(trimmed)
      this.setPairing({ mode: "answer", code: answer, error: "", pin })
    } catch {
      this.setPairing({ mode: "idle", code: "", error: "That invite code is not valid", pin: "" })
    }
  }

  completeInvite = async (answer: string): Promise<void> => {
    const link = this.pendingLink
    if (!link) return
    const trimmed = answer.trim()
    if (!trimmed) {
      this.setPairing({ mode: this.state.pairing.mode, code: this.state.pairing.code, error: "Paste the answer code first" })
      return
    }
    try {
      await link.applyAnswer(trimmed)
      this.setPairing({ mode: "connecting", code: "", error: "" })
    } catch {
      this.setPairing({ mode: "invite", code: this.state.pairing.code, error: "That answer code is not valid" })
    }
  }

  /** Create a 6-digit PIN invite and publish the offer to the backend by PIN. */
  createPinInvite = async (): Promise<void> => {
    this.cancelPairing()
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      this.setPairing({ mode: "idle", code: "", error: "Start the backend to pair by 6-digit code", pin: "" })
      return
    }
    const link = this.makeLink()
    this.pendingLink = link
    const pin = randomPin()
    this.setPairing({ mode: "connecting", code: "", error: "", pin })
    try {
      const packed = await link.createOffer(pin)
      this.sendJson({ type: "pin_offer", pin, code: packed })
      this.pinForPoll = pin
      this.setPairing({ mode: "waiting", code: "", error: "", pin })
      this.pollPinAnswer(pin)
    } catch {
      this.setPairing({ mode: "idle", code: "", error: "Could not create a PIN invite", pin: "" })
    }
  }

  /** Join a PIN invite: fetch the offer by PIN, answer it and publish the answer. */
  joinByPin = (pinInput: string): void => {
    const pin = pinInput.trim()
    if (pin.length !== 6) {
      this.setPairing({ mode: "idle", code: "", error: "Enter the 6-digit code", pin })
      return
    }
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      this.setPairing({ mode: "idle", code: "", error: "Start the backend to pair by 6-digit code", pin })
      return
    }
    this.cancelPairing()
    const link = this.makeLink()
    this.pendingLink = link
    this.setPairing({ mode: "joining", code: "", error: "", pin })
    this.sendJson({ type: "pin_join", pin })
  }

  /**
   * Join a room and immediately start a 6-digit PIN exchange. Used by QR
   * pairing so scanning a code completes the connection with no paste-back.
   */
  joinRoomWithPin = (roomRaw: string, pinInput: string): void => {
    const pin = pinInput.trim()
    if (pin.length !== 6) return
    const room = persistRoom(roomRaw)
    if (room !== this.state.room) {
      this.state = { ...this.state, room, peers: [] }
      this.notify()
      this.disconnect()
      this.connect()
    }
    let tries = 0
    const attempt = () => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.joinByPin(pin)
        return
      }
      tries += 1
      if (tries > 40) {
        this.setPairing({
          mode: "idle",
          code: "",
          error: "Could not reach the relay to finish QR pairing",
          pin,
        })
        return
      }
      window.setTimeout(attempt, 250)
    }
    attempt()
  }

  private pollPinAnswer(pin: string): void {
    if (this.pinPollTimer !== null) window.clearTimeout(this.pinPollTimer)
    this.pinPollTimer = window.setTimeout(() => {
      this.pinPollTimer = null
      if (this.state.pairing.mode !== "waiting" || this.pinForPoll !== pin) return
      this.sendJson({ type: "pin_get_answer", pin })
      this.pollPinAnswer(pin)
    }, 1500)
  }

  private stopPinPoll(): void {
    if (this.pinPollTimer !== null) {
      window.clearTimeout(this.pinPollTimer)
      this.pinPollTimer = null
    }
    this.pinForPoll = ""
  }

  cancelPairing = (): void => {
    this.stopPinPoll()
    if (this.pendingLink) {
      this.pendingLink.close()
      this.pendingLink = null
    }
    if (this.state.pairing.mode !== "connected") {
      this.setPairing({ mode: "idle", code: "", error: "" })
    }
  }

  hidePairing = (): void => {
    this.setPairing({ mode: "idle", code: "", error: "" })
  }

  private makeLink(): DirectLink {
    let link: DirectLink
    link = new DirectLink({
      onMessage: (data) => this.onDirectMessage(link, data),
      onBinary: (buffer) => this.onBinary(buffer),
      onOpen: () => {
        link.sendText({
          type: "hello",
          id: this.state.selfId,
          name: this.state.settings.deviceName,
        })
      },
      onState: (connectionState) => {
        if (connectionState === "failed" || connectionState === "closed") {
          this.dropLink(link, "Direct connection lost")
        }
      },
    })
    return link
  }

  private onDirectMessage(link: DirectLink, data: Record<string, any>): void {
    if (data.type === "hello") {
      const key = `direct:${data.id}`
      this.links.set(key, link)
      this.linkKeys.set(link, key)
      this.linkNames.set(key, data.name ?? "Direct peer")
      if (this.pendingLink === link) this.pendingLink = null
      if (!this.state.peers.some((p) => p.id === key)) {
        this.set({
          peers: [
            ...this.state.peers,
            { id: key, name: data.name ?? "Direct peer", transport: "direct" },
          ],
          // A working direct link means the app is usable even if the relay is
          // down or paused — clear any stale "backend unreachable" error.
          error: "",
        })
      }
      this.setPairing({ mode: "connected", code: "", error: "" })
      return
    }

    const key = this.linkKeys.get(link)
    if (!key) return
    const name = this.linkNames.get(key) ?? "Direct peer"
    this.onControl(JSON.stringify({ ...data, from: key, from_name: name }))
  }

  private dropLink(link: DirectLink, reason: string): void {
    const key = this.linkKeys.get(link)
    this.linkKeys.delete(link)
    link.close()
    if (!key) return
    this.links.delete(key)
    this.linkNames.delete(key)
    this.set({ peers: this.state.peers.filter((p) => p.id !== key) })
    this.state.transfers.forEach((t) => {
      if (t.peerId === key && !isTerminal(t.status)) {
        this.updateTransfer(t.id, { status: "error", error: reason, finishedAt: Date.now() })
      }
    })
    if (this.state.pairing.mode === "connected") {
      this.setPairing({ mode: "idle", code: "", error: reason })
    }
  }

  private setPairing(pairing: PairingState): void {
    this.set({ pairing })
  }

  // ---------------------------------------------------------------- transfers

  sendFiles = (files: File[], peerId: string): void => {
    if (!files.length) return
    if (peerId === "") {
      this.set({ error: "Select a target device first" })
      return
    }
    const direct = peerId.startsWith("direct:")
    const socket = this.ws
    if (!direct && this.state.settings.p2pOnly) {
      this.set({
        error:
          "Peer-to-peer only is on: pair with this device first (Nearby devices → 6-digit code). File bytes never touch the relay.",
      })
      return
    }
    if (!direct && (!socket || socket.readyState !== WebSocket.OPEN)) {
      this.set({ error: "Not connected to the backend" })
      return
    }

    const peer = this.state.peers.find((p) => p.id === peerId)
    for (const file of files) {
      const id = uid()
      this.pendingFiles.set(id, file)
      this.addTransfer({
        id,
        filename: file.name,
        size: file.size,
        direction: "send",
        peerId,
        peerName: peer?.name ?? "Peer",
        transferred: 0,
        status: "pending",
        startedAt: Date.now(),
      })
      this.sendToPeer(peerId, {
        type: "transfer_request",
        transfer_id: id,
        filename: file.name,
        size: file.size,
      })
    }
  }

  accept = async (id: string): Promise<void> => {
    const transfer = this.find(id)
    if (!transfer || transfer.status !== "pending") return
    if (transfer.direction === "receive") {
      await this.prepareReceive(transfer)
    }
    this.sendToPeer(transfer.peerId, {
      type: "transfer_response",
      transfer_id: id,
      accepted: true,
    })
    this.updateTransfer(id, { status: "active", startedAt: Date.now() })
  }

  /** Open a disk sink when supported so large files never sit in memory. */
  private async prepareReceive(transfer: Transfer): Promise<void> {
    if (this.recv.has(transfer.id)) return
    const base: RecvBuffer = {
      parts: [],
      received: 0,
      size: transfer.size,
      filename: transfer.filename,
      peerId: transfer.peerId,
      hasher: new Sha256(),
      writeChain: Promise.resolve(),
    }
    const picker = getSavePicker()
    if (picker) {
      try {
        const handle = await picker({ suggestedName: transfer.filename })
        base.writer = await handle.createWritable()
      } catch {
        // User cancelled the save dialog or the API is unavailable: fall back to memory.
      }
    }
    this.recv.set(transfer.id, base)
  }

  reject = (id: string): void => {
    const transfer = this.find(id)
    if (!transfer || transfer.status !== "pending") return
    this.sendToPeer(transfer.peerId, {
      type: "transfer_response",
      transfer_id: id,
      accepted: false,
    })
    this.updateTransfer(id, { status: "rejected", finishedAt: Date.now() })
  }

  cancel = (id: string): void => {
    const transfer = this.find(id)
    if (!transfer) return
    if (!isTerminal(transfer.status)) {
      this.sendToPeer(transfer.peerId, { type: "transfer_cancel", transfer_id: id })
      this.pendingFiles.delete(id)
      const recv = this.recv.get(id)
      if (recv?.writer) {
        void recv.writeChain.then(() => recv.writer?.close()).catch(() => undefined)
      }
      this.recv.delete(id)
      this.updateTransfer(id, { status: "cancelled", finishedAt: Date.now() })
    }
  }

  pause = (id: string): void => {
    const transfer = this.find(id)
    if (!transfer || transfer.direction !== "send" || transfer.status !== "active") return
    this.updateTransfer(id, { status: "paused" })
  }

  resume = (id: string): void => {
    const transfer = this.find(id)
    if (!transfer || transfer.direction !== "send" || transfer.status !== "paused") return
    this.updateTransfer(id, { status: "active" })
  }

  private find(id: string): Transfer | undefined {
    return this.state.transfers.find((t) => t.id === id)
  }

  private set(patch: Partial<State>): void {
    this.state = { ...this.state, ...patch }
    this.notify()
  }

  private notify(): void {
    if (this.notifyTimer !== null) return
    this.notifyTimer = window.setTimeout(() => {
      this.notifyTimer = null
      this.listeners.forEach((listener) => listener())
    }, 60)
  }

  private addTransfer(transfer: Transfer): void {
    this.state = { ...this.state, transfers: [...this.state.transfers, transfer] }
    this.notify()
  }

  private updateTransfer(id: string, patch: Partial<Transfer>): void {
    let next: Transfer | undefined
    const transfers = this.state.transfers.map((t) => {
      if (t.id !== id) return t
      next = { ...t, ...patch }
      return next
    })
    if (!next) return
    this.state = { ...this.state, transfers }
    if (isTerminal(next.status)) this.upsertHistory(next)
    this.notify()
  }

  private upsertHistory(transfer: Transfer): void {
    const existing = this.state.history.filter((t) => t.id !== transfer.id)
    const history = [transfer, ...existing].slice(0, HISTORY_LIMIT)
    this.state = { ...this.state, history }
    persistHistory(history)
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer !== null || this.manuallyClosed || this.state.paused) return
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null
      this.connect()
    }, 3000)
  }

  /** Poll the relay for a quota-saver pause and keep the UI in sync. */
  checkStatus = async (): Promise<void> => {
    const status = await fetchStatus()
    const paused = status.paused || status.maintenance
    const message = status.paused
      ? status.message || "WiFiDrop is paused to save quota."
      : status.maintenanceMessage || "Signalling is temporarily paused."
    if (paused !== this.state.paused || message !== this.state.pausedMessage) {
      this.set({ paused, pausedMessage: paused ? message : "" })
      if (paused) {
        this.manuallyClosed = true
        if (this.reconnectTimer !== null) {
          window.clearTimeout(this.reconnectTimer)
          this.reconnectTimer = null
        }
        const socket = this.ws
        this.ws = null
        socket?.close()
        this.set({
          connected: false,
          peers: this.state.peers.filter((p) => p.transport === "direct"),
        })
      } else {
        this.manuallyClosed = false
        this.connect()
      }
    }
  }

  private sendJson(payload: Record<string, unknown>): void {
    const socket = this.ws
    if (!socket || socket.readyState !== WebSocket.OPEN) return
    socket.send(JSON.stringify(payload))
  }

  private sendToPeer(peerId: string, payload: Record<string, unknown>): void {
    if (peerId.startsWith("direct:")) {
      this.links.get(peerId)?.sendText(payload)
      return
    }
    this.sendJson({ ...payload, to: peerId })
  }

  private onControl(raw: string): void {
    let message: Record<string, any>
    try {
      message = JSON.parse(raw)
    } catch {
      return
    }

    switch (message.type) {
      case "welcome": {
        const peers = ((message.peers as Peer[]) ?? []).map((p) => ({ ...p, transport: "server" as const }))
        const direct = this.state.peers.filter((p) => p.transport === "direct")
        this.set({ peers: [...peers, ...direct], selfId: message.peer_id ?? this.state.selfId })
        break
      }
      case "peer_joined": {
        const peer = message.peer as Peer
        if (!peer || peer.id === this.state.selfId) break
        if (this.state.peers.some((p) => p.id === peer.id)) break
        this.set({ peers: [...this.state.peers, { ...peer, transport: "server" }] })
        break
      }
      case "peer_left": {
        const peerId = message.peer_id as string
        this.set({ peers: this.state.peers.filter((p) => p.id !== peerId) })
        this.state.transfers.forEach((t) => {
          if (t.peerId === peerId && !isTerminal(t.status)) {
            this.updateTransfer(t.id, { status: "error", error: "Peer disconnected", finishedAt: Date.now() })
          }
        })
        break
      }
      case "transfer_request": {
        const id = message.transfer_id as string
        if (!id || this.find(id)) break
        const from = String(message.from ?? "")
        if (this.state.settings.p2pOnly && !from.startsWith("direct:")) {
          // Never accept file bytes over the relay while strict privacy is on.
          this.sendToPeer(from, {
            type: "transfer_response",
            transfer_id: id,
            accepted: false,
            reason: "Receiver is peer-to-peer only",
          })
          break
        }
        this.addTransfer({
          id,
          filename: message.filename ?? "file",
          size: Number(message.size) || 0,
          direction: "receive",
          peerId: message.from,
          peerName: message.from_name ?? "Peer",
          transferred: 0,
          status: "pending",
          startedAt: Date.now(),
        })
        if (this.state.settings.autoAccept) this.accept(id)
        break
      }
      case "transfer_response": {
        const id = message.transfer_id as string
        const transfer = this.find(id)
        if (!transfer) break
        if (!message.accepted) {
          this.pendingFiles.delete(id)
          this.updateTransfer(id, { status: "rejected", finishedAt: Date.now() })
          break
        }
        const file = this.pendingFiles.get(id)
        if (!file) {
          this.updateTransfer(id, { status: "error", error: "File no longer available", finishedAt: Date.now() })
          break
        }
        this.updateTransfer(id, { status: "active" })
        this.sendChain = this.sendChain
          .then(() => this.pump(file, id, transfer.peerId))
          .catch(() => undefined)
        break
      }
      case "stream_start": {
        const id = message.transfer_id as string
        if (!message.from || !id) break
        if (this.state.settings.p2pOnly && !String(message.from).startsWith("direct:")) {
          // Strict privacy: drop any file stream arriving over the relay.
          break
        }
        if (!this.find(id)) {
          this.addTransfer({
            id,
            filename: message.filename ?? "file",
            size: Number(message.size) || 0,
            direction: "receive",
            peerId: message.from,
            peerName: message.from_name ?? "Peer",
            transferred: 0,
            status: "active",
            startedAt: Date.now(),
          })
        }
        // Keep an already-prepared sink (opened when the user accepted).
        if (!this.recv.has(id)) {
          this.recv.set(id, {
            parts: [],
            received: 0,
            size: Number(message.size) || 0,
            filename: message.filename ?? "file",
            peerId: message.from,
            hasher: new Sha256(),
            writeChain: Promise.resolve(),
          })
        }
        this.updateTransfer(id, { status: "active" })
        break
      }
      case "stream_end": {
        const id = message.transfer_id as string
        if (id) void this.finishReceive(id)
        break
      }
      case "transfer_complete": {
        const id = message.transfer_id as string
        const transfer = this.find(id)
        if (!transfer) break
        const sha = message.sha256 as string | undefined
        const verified = transfer.localSha && sha ? transfer.localSha === sha : transfer.verified
        this.updateTransfer(id, { sha256: sha ?? transfer.sha256, verified })
        break
      }
      case "transfer_received": {
        const id = message.transfer_id as string
        const transfer = this.find(id)
        if (!transfer) break
        const verified = transfer.sha256 && message.sha256 ? transfer.sha256 === message.sha256 : undefined
        this.updateTransfer(id, { verified })
        break
      }
      case "text_share": {
        const text = String(message.text ?? "")
        if (!text) break
        this.addSharedText({
          id: uid(),
          text,
          direction: "received",
          peerId: String(message.from ?? ""),
          peerName: message.from_name ?? "Peer",
          at: Date.now(),
        })
        break
      }
      case "transfer_cancel": {
        const id = message.transfer_id as string
        if (!id) break
        this.pendingFiles.delete(id)
        const recv = this.recv.get(id)
        if (recv?.writer) {
          void recv.writeChain.then(() => recv.writer?.close()).catch(() => undefined)
        }
        this.recv.delete(id)
        this.updateTransfer(id, { status: "cancelled", finishedAt: Date.now() })
        break
      }
      case "peer_offline": {
        const id = message.transfer_id as string
        if (id) {
          this.pendingFiles.delete(id)
          this.updateTransfer(id, { status: "error", error: "Peer went offline", finishedAt: Date.now() })
        }
        break
      }
      case "error": {
        this.set({ error: message.message ?? "Backend error" })
        break
      }
      case "pin_offer_ok": {
        // Inviter: offer is published, keep waiting for an answer.
        break
      }
      case "pin_offer_code": {
        // Joiner: we received the offer for the PIN. Answer it and publish.
        const pin = message.pin as string
        const code = message.code as string
        const link = this.pendingLink
        if (!link || this.state.pairing.mode !== "joining") break
        link
          .acceptOffer(code)
          .then((answer) => {
            this.sendJson({ type: "pin_answer", pin, code: answer })
            this.setPairing({ mode: "connecting", code: "", error: "", pin })
          })
          .catch(() => {
            this.setPairing({ mode: "idle", code: "", error: "Could not answer that PIN invite", pin: "" })
          })
        break
      }
      case "pin_answer_code": {
        // Inviter: answer arrived, finish the connection.
        const code = message.code as string
        const link = this.pendingLink
        if (!link) break
        this.stopPinPoll()
        link
          .applyAnswer(code)
          .then(() => this.setPairing({ mode: "connecting", code: "", error: "" }))
          .catch(() => this.setPairing({ mode: "idle", code: "", error: "Could not finish the PIN connection", pin: "" }))
        break
      }
      case "pin_answer_ok": {
        // Joiner: answer published; wait for the data channel to open.
        break
      }
      case "pin_waiting": {
        // Inviter: no answer yet, polling continues.
        break
      }
      case "pin_error": {
        this.stopPinPoll()
        this.setPairing({ mode: "idle", code: "", error: message.message ?? "PIN pairing failed", pin: "" })
        break
      }
      default:
        break
    }
  }

  private onBinary(buffer: ArrayBuffer): void {
    if (buffer.byteLength < 2) return
    const view = new DataView(buffer)
    const idLen = view.getUint16(0)
    if (buffer.byteLength < 2 + idLen) return
    const id = new TextDecoder().decode(new Uint8Array(buffer, 2, idLen))
    const payload = buffer.slice(2 + idLen)

    const recv = this.recv.get(id)
    if (!recv) return
    recv.hasher.update(new Uint8Array(payload))
    recv.received += payload.byteLength
    if (recv.writer) {
      const writer = recv.writer
      recv.writeChain = recv.writeChain
        .then(() => writer.write(payload))
        .catch(() => undefined)
    } else {
      recv.parts.push(payload)
    }
    this.updateTransfer(id, { transferred: recv.received, status: "active" })
  }

  private encodeFrame(id: string, chunk: ArrayBuffer): ArrayBuffer {
    const idBytes = new TextEncoder().encode(id)
    const frame = new Uint8Array(2 + idBytes.length + chunk.byteLength)
    new DataView(frame.buffer).setUint16(0, idBytes.length)
    frame.set(idBytes, 2)
    frame.set(new Uint8Array(chunk), 2 + idBytes.length)
    return frame.buffer
  }

  private async pump(file: File, id: string, peerId: string): Promise<void> {
    const initial = this.find(id)
    if (!initial || isTerminal(initial.status)) return

    const direct = peerId.startsWith("direct:") ? this.links.get(peerId) : null
    const socket = this.ws
    if (!direct && !socket) return

    this.sendToPeer(peerId, {
      type: "stream_start",
      transfer_id: id,
      filename: file.name,
      size: file.size,
    })

    let offset = 0
    const hasher = new Sha256()
    try {
      while (offset < file.size) {
        const transfer = this.find(id)
        if (!transfer) return
        if (transfer.status === "cancelled" || transfer.status === "rejected" || transfer.status === "error") return
        if (transfer.status === "paused") {
          await new Promise((r) => setTimeout(r, 150))
          continue
        }
        if (direct ? !direct.connected : socket?.readyState !== WebSocket.OPEN) {
          this.updateTransfer(id, { status: "error", error: "Connection lost", finishedAt: Date.now() })
          return
        }

        const buffer = await file.slice(offset, offset + CHUNK_SIZE).arrayBuffer()
        hasher.update(new Uint8Array(buffer))
        const frame = this.encodeFrame(id, buffer)
        if (direct) {
          direct.sendBinary(frame)
        } else {
          socket!.send(frame)
        }
        offset += buffer.byteLength
        this.updateTransfer(id, { transferred: offset, status: "active" })

        const buffered = direct ? direct.bufferedAmount : socket?.bufferedAmount ?? 0
        if (buffered > HIGH_WATER) {
          if (direct) {
            await direct.waitDrain(HIGH_WATER)
          } else {
            while (socket && socket.readyState === WebSocket.OPEN && socket.bufferedAmount > HIGH_WATER) {
              await new Promise((r) => setTimeout(r, 20))
            }
          }
        }
      }

      this.sendToPeer(peerId, { type: "stream_end", transfer_id: id })
      this.updateTransfer(id, { status: "verifying" })

      const sha256 = digestToHex(hasher.digest())
      this.updateTransfer(id, { sha256 })
      this.sendToPeer(peerId, { type: "transfer_complete", transfer_id: id, sha256 })
      this.updateTransfer(id, { status: "completed", transferred: file.size, finishedAt: Date.now() })
      this.pendingFiles.delete(id)
    } catch {
      this.updateTransfer(id, { status: "error", error: "Transfer failed", finishedAt: Date.now() })
    }
  }

  private async finishReceive(id: string): Promise<void> {
    const recv = this.recv.get(id)
    if (!recv) return
    this.recv.delete(id)

    const transfer = this.find(id)
    if (!transfer || transfer.status === "cancelled") return

    this.updateTransfer(id, { status: "verifying", transferred: recv.received })

    const digest = digestToHex(recv.hasher.digest())

    if (recv.writer) {
      // File was streamed straight to disk during the transfer.
      try {
        await recv.writeChain
        await recv.writer.close()
      } catch {
        this.updateTransfer(id, { status: "error", error: "Could not finish writing the file", finishedAt: Date.now() })
        return
      }
    } else {
      const blob = new Blob(recv.parts)
      recv.parts = []
      this.download(blob, recv.filename)
    }

    const latest = this.find(id)
    if (!latest || latest.status === "cancelled") return

    const verified = latest.sha256 ? latest.sha256 === digest : undefined
    this.updateTransfer(id, {
      status: "completed",
      transferred: recv.received,
      localSha: digest,
      verified,
      finishedAt: Date.now(),
    })

    this.sendToPeer(recv.peerId, { type: "transfer_received", transfer_id: id, sha256: digest })
  }

  private download(blob: Blob, filename: string): void {
    try {
      const url = URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.download = filename
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch {
      // download blocked by the browser
    }
  }
}

export const store = new WiFiDropStore()

export function useStore(): State {
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot)
}
