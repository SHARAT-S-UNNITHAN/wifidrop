import {
  Upload,
  Wifi,
  History,
  Settings as SettingsIcon,
  ArrowRight,
  Shield,
  Zap,
  HardDrive,
  Clipboard,
  CheckCircle2,
  ArrowUpRight,
  ArrowDownLeft,
  Sparkles,
  Clock,
} from "lucide-react"
import { useStore } from "../lib/store"
import { formatBytes, timeAgo } from "../lib/format"

const actions = [
  {
    key: "send",
    title: "Send files",
    desc: "Pick files and beam them to a nearby device.",
    icon: Upload,
    accent: "from-indigo-500 to-violet-500",
  },
  {
    key: "text",
    title: "Share text",
    desc: "Send links and clipboard snippets instantly.",
    icon: Clipboard,
    accent: "from-cyan-500 to-teal-500",
  },
  {
    key: "devices",
    title: "Nearby devices",
    desc: "See peers on this Wi-Fi or pair with a PIN.",
    icon: Wifi,
    accent: "from-emerald-500 to-teal-500",
  },
  {
    key: "history",
    title: "Transfer history",
    desc: "Review verified and cancelled transfers.",
    icon: History,
    accent: "from-fuchsia-500 to-rose-500",
  },
]

const highlights = [
  { icon: Zap, label: "LAN speed", value: "5–15 MB/s typical" },
  { icon: HardDrive, label: "Max file size", value: "10 GB on Chrome" },
  { icon: Shield, label: "Integrity", value: "SHA-256 verified" },
  { icon: Wifi, label: "Transport", value: "Peer-to-peer only" },
]

export default function Dashboard() {
  const state = useStore()
  const active = state.transfers.filter(
    (t) => t.status === "active" || t.status === "pending" || t.status === "paused" || t.status === "verifying",
  ).length
  const completed = state.history.filter((t) => t.status === "completed")
  const verified = state.history.filter((t) => t.verified).length
  const moved = completed.reduce((sum, t) => sum + t.size, 0)

  const stats = [
    { label: "Devices nearby", value: String(state.peers.length), icon: Zap, tint: "text-indigo-300" },
    { label: "Live transfers", value: String(active), icon: HardDrive, tint: "text-cyan-300" },
    { label: "Files delivered", value: String(completed.length), icon: CheckCircle2, tint: "text-emerald-300" },
    { label: "Data moved", value: formatBytes(moved), icon: Shield, tint: "text-violet-300" },
  ]

  const recentMap = new Map<string, (typeof state.history)[number]>()
  for (const t of [...state.transfers.filter((t) => t.status !== "pending"), ...state.history]) {
    if (!recentMap.has(t.id)) recentMap.set(t.id, t)
  }
  const recent = [...recentMap.values()]
    .sort((a, b) => (b.finishedAt ?? b.startedAt) - (a.finishedAt ?? a.startedAt))
    .slice(0, 5)

  return (
    <div className="space-y-7">
      {/* Hero */}
      <section className="wd-card relative overflow-hidden p-6 sm:p-9">
        <div className="pointer-events-none absolute inset-0 wd-grid-fade opacity-60" />
        <div className="pointer-events-none absolute -right-24 -top-28 h-72 w-72 rounded-full bg-cyan-400/20 blur-3xl" />
        <div className="pointer-events-none absolute -left-16 bottom-0 h-56 w-56 rounded-full bg-indigo-500/25 blur-3xl" />

        <div className="relative">
          <span className="wd-pill border border-white/12 bg-white/5 text-slate-200">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                state.connected ? "bg-emerald-400 wd-live" : "bg-rose-400 animate-pulse"
              }`}
            />
            {state.connected
              ? `${state.settings.deviceName} · connected`
              : "Connecting to the relay…"}
          </span>

          <h1 className="mt-5 max-w-2xl text-3xl font-semibold leading-tight tracking-tight text-white sm:text-[2.6rem]">
            Move files at <span className="wd-gradient-text">Wi-Fi speed.</span>
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
            Share files and text between your phone and computer. File bytes travel only through a
            direct, encrypted peer-to-peer link — servers just help the devices find each other.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              onClick={() => (window.location.hash = "send")}
              className="wd-btn wd-btn-primary px-5 py-3 text-[15px]"
            >
              <Upload className="h-4 w-4" /> Send files
            </button>
            <button
              onClick={() => (window.location.hash = "devices")}
              className="wd-btn wd-btn-ghost px-5 py-3 text-[15px]"
            >
              <Wifi className="h-4 w-4" /> Find devices
            </button>
            <button
              onClick={() => (window.location.hash = "text")}
              className="wd-btn wd-btn-ghost px-5 py-3 text-[15px]"
            >
              <Clipboard className="h-4 w-4" /> Share text
            </button>
          </div>

          <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {highlights.map((h) => (
              <div key={h.label} className="wd-inset rounded-xl px-3 py-2.5">
                <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wide text-slate-400">
                  <h.icon className="h-3.5 w-3.5 text-cyan-300" /> {h.label}
                </div>
                <p className="mt-1 text-sm font-medium text-white">{h.value}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="wd-card wd-card-hover p-4">
            <div className="flex items-center justify-between">
              <s.icon className={`h-4.5 w-4.5 ${s.tint}`} />
              <Sparkles className="h-3.5 w-3.5 text-slate-700" />
            </div>
            <p className="mt-3 text-2xl font-semibold tracking-tight text-white">{s.value}</p>
            <p className="text-xs text-slate-400">{s.label}</p>
          </div>
        ))}
      </section>

      <div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
        {/* Quick actions */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-500">
              Quick actions
            </h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {actions.map((a) => (
              <button
                key={a.key}
                onClick={() => (window.location.hash = a.key)}
                className="wd-card wd-card-hover group flex items-start gap-4 p-5 text-left"
              >
                <div className={`rounded-xl bg-gradient-to-br ${a.accent} p-2.5 text-white shadow-lg`}>
                  <a.icon className="h-5 w-5" />
                </div>
                <div className="flex-1">
                  <p className="font-semibold text-white">{a.title}</p>
                  <p className="mt-0.5 text-sm leading-snug text-slate-400">{a.desc}</p>
                </div>
                <ArrowRight className="mt-1 h-4 w-4 text-slate-600 transition group-hover:translate-x-1 group-hover:text-white" />
              </button>
            ))}
          </div>

          <div className="wd-card flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-white/5 p-2 text-slate-300">
                <SettingsIcon className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-medium text-white">Device settings</p>
                <p className="text-xs text-slate-500">Name, auto-accept, identity and privacy.</p>
              </div>
            </div>
            <button
              onClick={() => (window.location.hash = "settings")}
              className="wd-btn wd-btn-ghost px-3 py-1.5 text-xs"
            >
              Open settings
            </button>
          </div>
        </section>

        {/* Recent activity */}
        <section className="wd-card p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-500">
              Recent activity
            </h2>
            <button
              onClick={() => (window.location.hash = "history")}
              className="text-xs text-slate-400 transition hover:text-white"
            >
              View all
            </button>
          </div>

          {recent.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-dashed border-white/10 p-8 text-center">
              <Clock className="mx-auto h-7 w-7 text-slate-600" />
              <p className="mt-2 text-sm text-slate-400">Nothing yet.</p>
              <p className="text-xs text-slate-600">Your first transfer will show up here.</p>
            </div>
          ) : (
            <ul className="mt-4 space-y-1.5">
              {recent.map((t) => (
                <li
                  key={t.id}
                  className="flex items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-white/5"
                >
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                      t.direction === "send"
                        ? "bg-indigo-500/15 text-indigo-300"
                        : "bg-emerald-500/15 text-emerald-300"
                    }`}
                  >
                    {t.direction === "send" ? (
                      <ArrowUpRight className="h-4 w-4" />
                    ) : (
                      <ArrowDownLeft className="h-4 w-4" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-slate-200">{t.filename}</p>
                    <p className="text-[11px] text-slate-500">
                      {formatBytes(t.size)} · {t.direction === "send" ? "to" : "from"} {t.peerName}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-[11px] text-slate-500">
                      {timeAgo(t.finishedAt ?? t.startedAt)}
                    </p>
                    {t.verified && (
                      <span className="inline-flex items-center gap-1 text-[10px] text-emerald-400">
                        <Shield className="h-2.5 w-2.5" /> verified
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
          {verified > 0 && (
            <p className="mt-4 flex items-center gap-1.5 border-t border-white/5 pt-3 text-[11px] text-slate-500">
              <Shield className="h-3.5 w-3.5 text-emerald-500/70" />
              {verified} transfer{verified === 1 ? "" : "s"} passed checksum verification.
            </p>
          )}
        </section>
      </div>
    </div>
  )
}
