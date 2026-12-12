import { useEffect, useState } from "react"
import {
  Wifi,
  Radar,
  Laptop,
  Smartphone,
  Copy,
  Check,
  AlertTriangle,
  RefreshCw,
  X,
  Link2,
  QrCode,
  ShieldCheck,
  DoorOpen,
  KeyRound,
  Plus,
  Share2,
} from "lucide-react"
import { store, useStore } from "../lib/store"
import DirectPairing from "../components/DirectPairing"
import {
  backendHttp,
  backendLabel,
  isRemoteBackend,
  randomRoom,
  roomInviteUrl,
} from "../lib/backend"

async function copyText(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value)
      return true
    }
    const area = document.createElement("textarea")
    area.value = value
    document.body.appendChild(area)
    area.select()
    document.execCommand("copy")
    area.remove()
    return true
  } catch {
    return false
  }
}

export default function NearbyDevices() {
  const state = useStore()
  const [selfIp, setSelfIp] = useState("")
  const [scanning, setScanning] = useState(false)
  const [copied, setCopied] = useState<"invite" | "code" | "">("")
  const [joinCode, setJoinCode] = useState("")

  useEffect(() => {
    let cancelled = false
    fetch(backendHttp("/api/discover"))
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("bad status"))))
      .then((data) => {
        if (!cancelled && data?.self) setSelfIp(data.self)
      })
      .catch(() => {
        if (!cancelled) setSelfIp("")
      })
    return () => {
      cancelled = true
    }
  }, [])

  const rescan = () => {
    setScanning(true)
    store.disconnect()
    window.setTimeout(() => {
      store.connect()
      setScanning(false)
    }, 500)
  }

  const flashCopy = (kind: "invite" | "code") => {
    setCopied(kind)
    window.setTimeout(() => setCopied(""), 1500)
  }

  const copyInvite = async () => {
    if (await copyText(roomInviteUrl(state.room))) flashCopy("invite")
  }

  const copyCode = async () => {
    if (await copyText(state.room)) flashCopy("code")
  }

  const newRoom = () => {
    store.setRoom(randomRoom(8))
    setJoinCode("")
  }

  const joinRoom = () => {
    const code = joinCode.trim()
    if (!code) return
    store.setRoom(code)
    setJoinCode("")
  }

  const sameDevice = (id: string) => id === state.selfId
  const localUrl = selfIp ? `http://${selfIp}:5173` : ""

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Nearby devices</h1>
          <p className="mt-1 text-sm text-slate-400">
            {state.connected
              ? `${state.peers.length} peer${state.peers.length === 1 ? "" : "s"} online in room “${state.room}”`
              : "Waiting for the relay connection…"}
          </p>
        </div>
        <button onClick={rescan} disabled={scanning} className="wd-btn wd-btn-ghost px-4 py-2 text-sm">
          <RefreshCw className={scanning ? "h-4 w-4 animate-spin" : "h-4 w-4"} /> Refresh
        </button>
      </header>

      {!state.connected && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-400/25 bg-amber-400/10 p-4 text-sm text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-medium">Relay not reachable</p>
            <p className="mt-0.5 text-amber-200/70">
              {isRemoteBackend()
                ? `Could not reach ${backendLabel()}. Check your connection, then refresh. You can still pair directly with a 6-digit code below.`
                : "Start the backend on port 8000, allow it through the firewall, then refresh. You can still pair directly with a 6-digit code below."}
            </p>
          </div>
        </div>
      )}

      {/* Room / invite isolation */}
      <section className="wd-card p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <DoorOpen className="h-4 w-4 text-indigo-300" />
            <p className="font-semibold text-white">Private room</p>
          </div>
          <span className="wd-pill bg-indigo-500/15 text-indigo-200">
            <span
              className={`h-1.5 w-1.5 rounded-full ${state.connected ? "bg-emerald-400" : "bg-slate-500"}`}
            />
            {state.connected ? "live" : "offline"}
          </span>
        </div>
        <p className="mt-1 text-sm text-slate-400">
          Only devices in the same room can see each other. Share the invite link or the room code —
          not the public URL — so strangers never appear as nearby devices.
        </p>

        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <code className="flex flex-1 items-center gap-2 truncate wd-inset rounded-xl px-3 py-2.5 text-sm text-slate-200">
            <KeyRound className="h-4 w-4 shrink-0 text-slate-500" />
            <span className="truncate font-mono tracking-wide">{state.room}</span>
          </code>
          <button onClick={() => void copyCode()} className="wd-btn wd-btn-ghost px-4 py-2.5 text-sm">
            {copied === "code" ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
            {copied === "code" ? "Copied" : "Copy code"}
          </button>
          <button onClick={() => void copyInvite()} className="wd-btn wd-btn-primary px-4 py-2.5 text-sm">
            {copied === "invite" ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
            {copied === "invite" ? "Copied" : "Copy invite"}
          </button>
        </div>

        <div className="mt-3 flex flex-col gap-2 border-t border-white/5 pt-3 sm:flex-row sm:items-center">
          <div className="flex flex-1 items-center gap-2">
            <input
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && joinRoom()}
              placeholder="Join a room code…"
              className="wd-input flex-1"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
            />
            <button
              onClick={joinRoom}
              disabled={!joinCode.trim()}
              className="wd-btn wd-btn-ghost px-4 py-2 text-sm disabled:opacity-40"
            >
              Join
            </button>
          </div>
          <button onClick={newRoom} className="wd-btn wd-btn-ghost px-4 py-2 text-sm">
            <Plus className="h-4 w-4" /> New room
          </button>
        </div>
      </section>

      <section className="space-y-2.5">
        <div className="wd-card flex items-center justify-between p-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-300">
              {/android|iphone|ipad/i.test(navigator.userAgent) ? (
                <Smartphone className="h-5 w-5" />
              ) : (
                <Laptop className="h-5 w-5" />
              )}
            </div>
            <div className="min-w-0">
              <p className="truncate font-medium text-white">{state.settings.deviceName}</p>
              <p className="truncate text-xs text-slate-500">
                {isRemoteBackend() ? "Connected · ready to share" : localUrl || backendLabel()}
              </p>
            </div>
          </div>
          <span className="wd-pill shrink-0 bg-indigo-500/15 text-indigo-200">This device</span>
        </div>

        {state.peers.map((peer) => (
          <div key={peer.id} className="wd-card wd-card-hover flex items-center gap-3 p-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-300">
              <Wifi className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium text-white">
                {peer.name}
                {sameDevice(peer.id) ? " (this device)" : ""}
              </p>
              <p className="text-xs text-slate-500">
                {peer.transport === "direct" ? "Encrypted direct link" : "Connected via relay"}
              </p>
            </div>
            <span
              className={`wd-pill shrink-0 ${
                peer.transport === "direct"
                  ? "bg-cyan-500/15 text-cyan-300"
                  : "bg-emerald-500/15 text-emerald-300"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  peer.transport === "direct" ? "bg-cyan-400" : "bg-emerald-400"
                }`}
              />
              {peer.transport === "direct" ? "Direct" : "Online"}
            </span>
            {peer.transport === "direct" && (
              <button
                onClick={() => store.removePeer(peer.id)}
                title="Disconnect"
                className="rounded-lg p-2 text-slate-500 transition hover:bg-white/5 hover:text-rose-300"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        ))}

        {state.connected && state.peers.length === 0 && (
          <div className="wd-card relative overflow-hidden p-10 text-center">
            <div className="pointer-events-none absolute inset-0 wd-grid-fade opacity-40" />
            <div className="relative">
              <Radar className="mx-auto h-8 w-8 animate-pulse text-indigo-400/70" />
              <p className="mt-3 font-medium text-white">No other devices yet</p>
              <p className="mx-auto mt-1 max-w-sm text-sm text-slate-400">
                Share the invite link with your other device — it joins this room automatically.
              </p>
            </div>
          </div>
        )}
      </section>

      <DirectPairing />

      <section className="wd-card p-5">
        <div className="flex items-center gap-2">
          <QrCode className="h-4 w-4 text-cyan-300" />
          <p className="font-semibold text-white">Open WiFiDrop on another device</p>
        </div>
        <p className="mt-1 text-sm text-slate-400">
          {isRemoteBackend()
            ? "Share this invite link. The other device opens the same site and lands in this room."
            : "Both devices must be on the same Wi-Fi (the 192.168.x.x network)."}
        </p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <code className="flex-1 truncate wd-inset rounded-xl px-3 py-2.5 text-sm text-slate-200">
            {isRemoteBackend() ? roomInviteUrl(state.room) : localUrl || roomInviteUrl(state.room)}
          </code>
          <button
            onClick={() => void copyInvite()}
            className="wd-btn wd-btn-ghost px-4 py-2.5 text-sm"
          >
            {copied === "invite" ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
            {copied === "invite" ? "Copied" : "Copy link"}
          </button>
        </div>
        <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-500/70" />
          The camera QR scanner needs HTTPS, which mobile browsers require for camera access.
        </p>
        <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
          <Link2 className="h-3.5 w-3.5 text-indigo-400/70" />
          No relay? Use the long code or QR under “Connect devices”.
        </p>
      </section>
    </div>
  )
}
