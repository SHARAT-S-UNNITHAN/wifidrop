/**
 * Pairing endpoint + room helpers.
 *
 * Local development: if VITE_BACKEND_URL is unset, we fall back to a service on
 * port 8000 of the current host.
 *
 * Hosted deployments: set VITE_BACKEND_URL to the pairing service base URL.
 *
 * File bytes never travel through this service when "Peer-to-peer only" is on;
 * it is used only for presence, pairing and room isolation.
 */

const ROOM_KEY = "wifidrop.room"
const ROOM_RE = /[^a-z0-9_-]/g

const rawEnv = (import.meta.env.VITE_BACKEND_URL as string | undefined)?.trim() ?? ""

function localFallback(): string {
  if (typeof window === "undefined") return "http://localhost:8000"
  const scheme = window.location.protocol === "https:" ? "https" : "http"
  return `${scheme}://${window.location.hostname}:8000`
}

export const backendBase: string = (rawEnv || localFallback()).replace(/\/+$/, "")

/** Absolute HTTP(S) URL for a backend path. */
export function backendHttp(path: string): string {
  return `${backendBase}${path.startsWith("/") ? path : `/${path}`}`
}

/** Absolute WS(S) URL for a backend path, honouring https -> wss. */
export function backendWs(path: string): string {
  const base = backendBase.replace(/^http:/i, "ws:").replace(/^https:/i, "wss:")
  return `${base}${path.startsWith("/") ? path : `/${path}`}`
}

/** Short label for the Settings screen, e.g. "wifidrop-hub.x.workers.dev". */
export function backendLabel(): string {
  try {
    return new URL(backendBase).host
  } catch {
    return backendBase.replace(/^https?:\/\//, "")
  }
}

/** True when a remote backend was configured at build time. */
export function isRemoteBackend(): boolean {
  return rawEnv !== ""
}

export type ServiceStatus = {
  paused: boolean
  message: string
  maintenance: boolean
  maintenanceMessage: string
}

/** Ask the relay whether the whole service is paused (quota saver). */
export async function fetchStatus(): Promise<ServiceStatus> {
  const fallback: ServiceStatus = {
    paused: false,
    message: "",
    maintenance: false,
    maintenanceMessage: "",
  }
  try {
    const res = await fetch(backendHttp("/status"), { cache: "no-store" })
    if (!res.ok) return fallback
    const data = (await res.json()) as Partial<ServiceStatus>
    return {
      paused: Boolean(data.paused),
      message: String(data.message ?? ""),
      maintenance: Boolean(data.maintenance),
      maintenanceMessage: String(data.maintenanceMessage ?? ""),
    }
  } catch {
    return fallback
  }
}

export function normalizeRoom(raw: string | null | undefined): string {
  const value = (raw ?? "").trim().toLowerCase().replace(ROOM_RE, "").slice(0, 48)
  return value || "main"
}

/** Room priority: ?room= in the URL, then localStorage, then "main". */
export function currentRoom(): string {
  if (typeof window !== "undefined") {
    try {
      const fromUrl = new URL(window.location.href).searchParams.get("room")
      if (fromUrl) {
        const room = normalizeRoom(fromUrl)
        try {
          localStorage.setItem(ROOM_KEY, room)
        } catch {
          // ignore
        }
        return room
      }
    } catch {
      // ignore
    }
    try {
      const stored = localStorage.getItem(ROOM_KEY)
      if (stored) return normalizeRoom(stored)
    } catch {
      // ignore
    }
  }
  // On the public cloud site, never drop a first-time visitor into a shared
  // "main" room where they would see strangers. Give each browser its own
  // private room; the invite link carries the code to the other device.
  if (isRemoteBackend()) {
    const room = randomRoom(8)
    try {
      localStorage.setItem(ROOM_KEY, room)
    } catch {
      // ignore
    }
    return room
  }
  return "main"
}

/** Persist a room code; returns the normalized value. */
export function setRoom(raw: string): string {
  const room = normalizeRoom(raw)
  try {
    localStorage.setItem(ROOM_KEY, room)
  } catch {
    // ignore
  }
  return room
}

/** Build a shareable invite URL that opens straight into a room. */
export function roomInviteUrl(room: string): string {
  if (typeof window === "undefined") return `?room=${normalizeRoom(room)}`
  const url = new URL(window.location.href)
  url.searchParams.set("room", normalizeRoom(room))
  url.hash = ""
  return url.toString()
}

const ROOM_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789"

/** Generate a short, human-friendly private room code. */
export function randomRoom(length = 8): string {
  let out = ""
  const bytes = new Uint8Array(length)
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes)
  } else {
    for (let i = 0; i < length; i += 1) bytes[i] = Math.floor(Math.random() * 256)
  }
  for (let i = 0; i < length; i += 1) {
    out += ROOM_ALPHABET[bytes[i] % ROOM_ALPHABET.length]
  }
  return out
}
