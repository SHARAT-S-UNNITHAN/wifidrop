/** Serverless browser-to-browser link using a WebRTC data channel. */

export type DirectHandlers = {
  onMessage: (data: Record<string, any>) => void
  onBinary: (buffer: ArrayBuffer) => void
  onState: (state: RTCPeerConnectionState) => void
  onOpen: () => void
}

function waitForIce(pc: RTCPeerConnection, timeoutMs = 8000): Promise<void> {
  if (pc.iceGatheringState === "complete") return Promise.resolve()
  return new Promise((resolve) => {
    const finish = () => {
      pc.removeEventListener("icegatheringstatechange", check)
      resolve()
    }
    const check = () => {
      if (pc.iceGatheringState === "complete") finish()
    }
    pc.addEventListener("icegatheringstatechange", check)
    window.setTimeout(finish, timeoutMs)
  })
}

/** Pack SDP into one copy/paste-safe line, with optional PIN prefix. */
export function packCode(sdp: string, pin?: string): string {
  const bytes = new TextEncoder().encode(sdp)
  let binary = ""
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i])
  const base64 = btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
  return `wfd1:${pin ? `${pin}:` : ""}${base64}`
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = ""
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i])
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
}

function base64UrlToBytes(raw: string): Uint8Array {
  let base64 = raw.replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/")
  while (base64.length % 4 !== 0) base64 += "="
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return bytes
}

async function deflateRaw(bytes: Uint8Array): Promise<Uint8Array> {
  const Ctor = (globalThis as unknown as { CompressionStream?: new (format: string) => any })
    .CompressionStream
  if (!Ctor) throw new Error("CompressionStream unavailable")
  const stream = new Ctor("deflate-raw")
  const writer = stream.writable.getWriter()
  void writer.write(bytes)
  void writer.close()
  const buffer = await new Response(stream.readable).arrayBuffer()
  return new Uint8Array(buffer)
}

async function inflateRaw(bytes: Uint8Array): Promise<Uint8Array> {
  const Ctor = (globalThis as unknown as { DecompressionStream?: new (format: string) => any })
    .DecompressionStream
  if (!Ctor) throw new Error("DecompressionStream unavailable")
  const stream = new Ctor("deflate-raw")
  const writer = stream.writable.getWriter()
  void writer.write(bytes)
  void writer.close()
  const buffer = await new Response(stream.readable).arrayBuffer()
  return new Uint8Array(buffer)
}

/**
 * Compressed variant used for QR codes. SDP compresses very well, which cuts
 * the QR from ~180 modules per side to roughly half, so phone cameras can
 * actually resolve it. Falls back to the plain format when unsupported.
 */
export async function packCodeCompact(sdp: string, pin?: string): Promise<string> {
  const legacy = packCode(sdp, pin)
  try {
    const packed = await deflateRaw(new TextEncoder().encode(sdp))
    const compact = `wfd2:${pin ? `${pin}:` : ""}${bytesToBase64Url(packed)}`
    return compact.length < legacy.length ? compact : legacy
  } catch {
    return legacy
  }
}

/** Unpack a token into { pin, sdp }. Also tolerates broken whitespace. */
export function unpackCode(code: string): { pin: string; sdp: string } {
  const trimmed = code.trim()
  if (trimmed.startsWith("wfd2:")) {
    const rest = trimmed.slice(5)
    const colon = rest.indexOf(":")
    return { pin: colon === -1 ? "" : rest.slice(0, colon), sdp: "" }
  }
  if (!trimmed.startsWith("wfd1:")) return { pin: "", sdp: trimmed }
  const rest = trimmed.slice(5)
  // New format: "<pin>:<base64url>"; older format: "<base64url>" with no PIN.
  const colon = rest.indexOf(":")
  const pin = colon === -1 ? "" : rest.slice(0, colon)
  const raw = colon === -1 ? rest : rest.slice(colon + 1)
  const bytes = base64UrlToBytes(raw)
  return { pin, sdp: new TextDecoder().decode(bytes) }
}

/** Async unpack that transparently handles compressed tokens. */
export async function unpackCodeAsync(code: string): Promise<{ pin: string; sdp: string }> {
  const trimmed = code.trim()
  if (!trimmed.startsWith("wfd2:")) return unpackCode(trimmed)
  const rest = trimmed.slice(5)
  const colon = rest.indexOf(":")
  const pin = colon === -1 ? "" : rest.slice(0, colon)
  const raw = colon === -1 ? rest : rest.slice(colon + 1)
  const bytes = base64UrlToBytes(raw)
  const inflated = await inflateRaw(bytes)
  return { pin, sdp: new TextDecoder().decode(inflated) }
}

export class DirectLink {
  private handlers: DirectHandlers
  private pc: RTCPeerConnection
  private dc: RTCDataChannel | null = null
  private open = false

  constructor(handlers: DirectHandlers) {
    this.handlers = handlers
    this.pc = new RTCPeerConnection({ iceServers: [] })
    this.pc.onconnectionstatechange = () => this.handlers.onState(this.pc.connectionState)
    this.pc.ondatachannel = (event) => this.attach(event.channel)
  }

  get connected(): boolean {
    return this.open
  }

  get bufferedAmount(): number {
    return this.dc?.bufferedAmount ?? 0
  }

  async createOffer(pin?: string): Promise<string> {
    const channel = this.pc.createDataChannel("wifidrop", { ordered: true })
    this.attach(channel)
    const offer = await this.pc.createOffer()
    await this.pc.setLocalDescription(offer)
    await waitForIce(this.pc)
    return packCodeCompact(this.pc.localDescription?.sdp ?? "", pin)
  }

  async acceptOffer(code: string): Promise<string> {
    const { pin, sdp } = await unpackCodeAsync(code)
    await this.pc.setRemoteDescription({ type: "offer", sdp })
    const answer = await this.pc.createAnswer()
    await this.pc.setLocalDescription(answer)
    await waitForIce(this.pc)
    return packCodeCompact(this.pc.localDescription?.sdp ?? "", pin)
  }

  async applyAnswer(code: string): Promise<void> {
    const { sdp } = await unpackCodeAsync(code)
    await this.pc.setRemoteDescription({ type: "answer", sdp })
  }

  sendText(payload: unknown): void {
    if (this.dc && this.dc.readyState === "open") {
      this.dc.send(JSON.stringify(payload))
    }
  }

  sendBinary(buffer: ArrayBuffer): void {
    if (this.dc && this.dc.readyState === "open") {
      this.dc.send(buffer)
    }
  }

  async waitDrain(threshold: number): Promise<void> {
    while (this.dc && this.dc.bufferedAmount > threshold) {
      await new Promise((resolve) => window.setTimeout(resolve, 20))
    }
  }

  close(): void {
    this.open = false
    try {
      this.dc?.close()
    } catch {
      // ignore
    }
    try {
      this.pc.close()
    } catch {
      // ignore
    }
  }

  private attach(channel: RTCDataChannel): void {
    this.dc = channel
    channel.binaryType = "arraybuffer"
    channel.bufferedAmountLowThreshold = 1024 * 1024
    channel.onopen = () => {
      this.open = true
      this.handlers.onOpen()
    }
    channel.onclose = () => {
      this.open = false
    }
    channel.onmessage = (event) => {
      if (typeof event.data === "string") {
        try {
          this.handlers.onMessage(JSON.parse(event.data))
        } catch {
          // ignore malformed message
        }
      } else if (event.data instanceof ArrayBuffer) {
        this.handlers.onBinary(event.data)
      }
    }
  }
}
