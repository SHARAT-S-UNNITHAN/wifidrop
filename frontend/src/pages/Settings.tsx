import { useEffect, useState, type ReactNode } from "react"
import {
  Shield,
  Download,
  Info,
  Server,
  Check,
  X,
  Gauge,
  Trash2,
  RotateCcw,
  History,
  HardDrive,
  User,
  Sparkles,
  Clipboard,
  Copy,
  ChevronDown,
  Link2,
  Wifi,
  WifiOff,
} from "lucide-react"
import { store, useStore } from "../lib/store"
import { backendLabel, isRemoteBackend, roomInviteUrl } from "../lib/backend"

function Toggle({ on, onClick }: { on: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={on}
      className={`wd-toggle relative h-6 w-11 shrink-0 rounded-full transition ${on ? "bg-emerald-500" : "bg-[#151a21]"}`}
    >
      <span
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-[#1c222c] shadow-[2px_2px_5px_rgba(0,0,0,0.6),-1px_-1px_3px_rgba(255,255,255,0.08)] transition-all ${
          on ? "left-[22px]" : "left-0.5"
        }`}
      />
    </button>
  )
}

function Section({
  icon,
  title,
  children,
}: {
  icon: ReactNode
  title: string
  children: ReactNode
}) {
  return (
    <section className="wd-card p-5">
      <div className="flex items-center gap-2 text-white">
        {icon}
        <p className="font-semibold">{title}</p>
      </div>
      <div className="mt-4">{children}</div>
    </section>
  )
}

export default function Settings() {
  const state = useStore()
  const [name, setName] = useState(state.settings.deviceName)
  const [saved, setSaved] = useState(false)
  const [details, setDetails] = useState(false)
  const [copied, setCopied] = useState("")

  useEffect(() => {
    setName(state.settings.deviceName)
  }, [state.settings.deviceName])

  const saveName = () => {
    store.setDeviceName(name)
    setSaved(true)
    window.setTimeout(() => setSaved(false), 1500)
  }

  const copy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(key)
      window.setTimeout(() => setCopied(""), 1500)
    } catch {
      // clipboard unavailable
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-white">Settings</h1>
        <p className="mt-1 text-sm text-slate-400">Stored locally in this browser.</p>
      </header>

      <Section icon={<User className="h-4 w-4 text-indigo-300" />} title="Device name">
        <p className="text-sm text-slate-400">Other devices see this name in Nearby devices.</p>
        <div className="mt-3 flex gap-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && saveName()}
            className="wd-input flex-1"
          />
          <button onClick={saveName} className="wd-btn wd-btn-primary px-4">
            {saved ? <Check className="h-4 w-4" /> : null}
            {saved ? "Saved" : "Save"}
          </button>
        </div>
      </Section>

      <Section icon={<Shield className="h-4 w-4 text-blue-300" />} title="Security">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="flex items-center gap-2 text-sm text-slate-200">
              Peer-to-peer only
              <span className="wd-pill bg-emerald-500/15 text-emerald-300">Private</span>
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
              File bytes and text travel only through a direct WebRTC link. The relay and any cloud
              server never see them. Pair with a 6-digit code first.
            </p>
          </div>
          <Toggle
            on={state.settings.p2pOnly}
            onClick={() => store.setP2POnly(!state.settings.p2pOnly)}
          />
        </div>
        <div className="mt-4 flex items-center justify-between gap-4 border-t border-white/5 pt-3">
          <div>
            <p className="text-sm text-slate-200">Auto-accept incoming files</p>
            <p className="mt-0.5 text-xs text-slate-500">
              Skips the Accept prompt. Use only on trusted networks.
            </p>
          </div>
          <Toggle
            on={state.settings.autoAccept}
            onClick={() => store.setAutoAccept(!state.settings.autoAccept)}
          />
        </div>
        <div className="mt-4 flex items-center justify-between gap-4 border-t border-white/5 pt-3">
          <div>
            <p className="text-sm text-slate-200">Checksum verification</p>
            <p className="mt-0.5 text-xs text-slate-500">
              SHA-256 is always compared after each transfer.
            </p>
          </div>
          <span className="wd-pill bg-emerald-500/15 text-emerald-300">Always on</span>
        </div>
      </Section>

      <Section icon={<Server className="h-4 w-4 text-violet-300" />} title="Connection">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="flex items-center gap-2 text-sm text-slate-200">
              {state.connected ? (
                <Wifi className="h-4 w-4 text-emerald-400" />
              ) : (
                <WifiOff className="h-4 w-4 text-rose-400" />
              )}
              {state.connected ? "Signalling relay connected" : "Signalling relay offline"}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              The relay only helps devices find each other and pair. File bytes and text go straight
              between devices and never pass through it.
            </p>
          </div>
          <span
            className={`wd-pill shrink-0 ${
              state.connected
                ? "bg-emerald-500/15 text-emerald-300"
                : "bg-rose-500/15 text-rose-300"
            }`}
          >
            {isRemoteBackend() ? "Cloud" : "Local"}
          </span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="wd-inset rounded-xl p-4">
            <p className="text-xs uppercase tracking-[0.16em] text-slate-500">Private room</p>
            <p className="mt-1 truncate font-mono text-sm text-slate-200">{state.room}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                onClick={() => copy("room", state.room)}
                className="wd-btn wd-btn-ghost px-3 py-1.5 text-xs"
              >
                <Copy className="h-3.5 w-3.5" />
                {copied === "room" ? "Copied" : "Copy code"}
              </button>
              <button
                onClick={() => copy("invite", roomInviteUrl(state.room))}
                className="wd-btn wd-btn-ghost px-3 py-1.5 text-xs"
              >
                <Link2 className="h-3.5 w-3.5" />
                {copied === "invite" ? "Copied" : "Copy invite link"}
              </button>
            </div>
          </div>
          <div className="wd-inset rounded-xl p-4">
            <p className="text-xs uppercase tracking-[0.16em] text-slate-500">In this room</p>
            <p className="mt-1 text-sm text-slate-200">
              {state.peers.length} other device{state.peers.length === 1 ? "" : "s"} online
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              People outside your room cannot see this device. Share the invite link to bring in a
              phone or PC.
            </p>
          </div>
        </div>

        <button
          onClick={() => setDetails((v) => !v)}
          className="mt-4 flex w-full items-center justify-between rounded-xl px-1 py-2 text-xs text-slate-400 transition hover:text-slate-200"
          aria-expanded={details}
        >
          <span>Technical details</span>
          <ChevronDown className={`h-4 w-4 transition ${details ? "rotate-180" : ""}`} />
        </button>

        {details && (
          <div className="wd-inset rounded-xl p-4">
            <dl className="space-y-3 text-sm">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-400">Backend</dt>
                <dd className="truncate text-slate-200">{backendLabel()}</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-400">Mode</dt>
                <dd className="text-slate-200">
                  {isRemoteBackend() ? "Cloud signalling (Worker)" : "Local LAN backend"}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="shrink-0 text-slate-400">Peer ID</dt>
                <dd className="min-w-0 text-right">
                  <code className="font-mono text-xs text-slate-300">
                    {state.selfId.slice(0, 6)}…{state.selfId.slice(-4)}
                  </code>
                  <button
                    onClick={() => copy("peer", state.selfId)}
                    className="ml-2 align-middle text-indigo-300 transition hover:text-indigo-200"
                    title="Copy full peer ID"
                  >
                    <Copy className="inline h-3.5 w-3.5" />
                  </button>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                    {copied === "peer" ? "Copied. " : ""}A random identifier for this browser used
                    only to route signalling inside your room. It is not an account, carries no
                    personal data, and is not visible outside the room.
                  </p>
                </dd>
              </div>
            </dl>
          </div>
        )}
      </Section>

      <Section icon={<Download className="h-4 w-4 text-emerald-300" />} title="Downloads">
        <p className="text-sm text-slate-400">
          Received files are saved through your browser's save prompt, to the folder you choose.
        </p>
        <p className="mt-2 text-xs text-slate-500">
          On Android, Chrome saves to <span className="text-slate-300">Downloads/</span>. On desktop
          Chrome you can pick any folder for very large files.
        </p>
      </Section>

      <Section icon={<Gauge className="h-4 w-4 text-amber-300" />} title="Size &amp; speed">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="wd-inset rounded-xl p-4">
            <div className="flex items-center gap-2 text-sm font-medium text-slate-200">
              <HardDrive className="h-4 w-4 text-cyan-300" /> File size limit
            </div>
            <p className="mt-1 text-sm text-slate-400">
              Up to <span className="text-white">10 GB</span> per file.
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Chrome and Edge stream directly to disk. Safari and Firefox buffer in memory, so keep
              those under ~500 MB.
            </p>
          </div>
          <div className="wd-inset rounded-xl p-4">
            <div className="flex items-center gap-2 text-sm font-medium text-slate-200">
              <Gauge className="h-4 w-4 text-amber-300" /> Transfer speed
            </div>
            <p className="mt-1 text-sm text-slate-400">
              Typically <span className="text-white">5–15 MB/s</span> over Wi-Fi.
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              256 KB chunks with live throughput and ETA on the Live transfers page.
            </p>
          </div>
        </div>
      </Section>

      <Section icon={<Clipboard className="h-4 w-4 text-cyan-300" />} title="Shared text">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm text-slate-200">Clipboard history</p>
            <p className="mt-0.5 text-xs text-slate-500">
              {state.sharedTexts.length} snippet{state.sharedTexts.length === 1 ? "" : "s"} stored in
              this browser.
            </p>
          </div>
          <button
            onClick={() => {
              if (state.sharedTexts.length === 0) return
              if (window.confirm("Clear shared text history?")) store.clearSharedTexts()
            }}
            disabled={state.sharedTexts.length === 0}
            className="wd-btn wd-btn-ghost px-3 py-2 text-sm disabled:opacity-40"
          >
            <Trash2 className="h-4 w-4" /> Clear
          </button>
        </div>
      </Section>

      <Section icon={<Trash2 className="h-4 w-4 text-rose-300" />} title="Data &amp; identity">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm text-slate-200">Transfer history</p>
              <p className="mt-0.5 text-xs text-slate-500">
                {state.history.length} record{state.history.length === 1 ? "" : "s"} stored locally.
              </p>
            </div>
            <button
              onClick={() => {
                if (state.history.length === 0) return
                if (window.confirm("Clear all transfer history? Received files are not deleted.")) {
                  store.clearHistory()
                }
              }}
              disabled={state.history.length === 0}
              className="wd-btn wd-btn-ghost px-3 py-2 text-sm disabled:opacity-40"
            >
              <History className="h-4 w-4" /> Clear
            </button>
          </div>
          <div className="flex items-center justify-between gap-4 border-t border-white/5 pt-3">
            <div>
              <p className="text-sm text-slate-200">Device identity</p>
              <p className="mt-0.5 text-xs text-slate-500">
                Gives this device a new ID. Peers see it as a new device and open transfers end.
              </p>
            </div>
            <button
              onClick={() => {
                if (
                  window.confirm(
                    "Reset this device's ID? Active connections will close and it will reconnect under a new ID.",
                  )
                ) {
                  store.resetIdentity()
                }
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-300 transition hover:bg-rose-500/20"
            >
              <RotateCcw className="h-4 w-4" /> Reset
            </button>
          </div>
        </div>
      </Section>

      <Section icon={<Sparkles className="h-4 w-4 text-violet-300" />} title="About">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm text-slate-200">WiFiDrop v1.0</p>
            <p className="mt-0.5 text-xs text-slate-500">By Sharat S Unnithan</p>
          </div>
          <button
            onClick={() => (window.location.hash = "about")}
            className="wd-btn wd-btn-ghost px-3 py-2 text-sm"
          >
            <Info className="h-4 w-4" /> About &amp; credits
          </button>
        </div>
      </Section>

      <Section icon={<Info className="h-4 w-4 text-slate-400" />} title="Privacy">
        <p className="text-sm leading-relaxed text-slate-400">
          With peer-to-peer only on, file bytes and text travel only over an encrypted WebRTC link.
          The relay helps devices discover each other and nothing else. No accounts, no telemetry,
          no stored files.
        </p>
      </Section>

      <p className="flex items-center gap-2 text-xs text-slate-500">
        {state.connected ? (
          <>
            <Check className="h-3.5 w-3.5 text-emerald-500" /> Relay reachable
          </>
        ) : (
          <>
            <X className="h-3.5 w-3.5 text-rose-500" /> Relay offline
          </>
        )}
      </p>
    </div>
  )
}
