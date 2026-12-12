import {
  ArrowUpRight,
  ArrowDownLeft,
  Pause,
  Play,
  StopCircle,
  CheckCircle2,
  ShieldCheck,
  ShieldAlert,
  HardDrive,
} from "lucide-react"
import { store, useStore } from "../lib/store"
import { formatBytes, formatEta, formatSpeed } from "../lib/format"
import type { Transfer } from "../lib/store"

function speedOf(t: Transfer): number {
  const elapsed = Math.max(0.5, ((t.finishedAt ?? Date.now()) - t.startedAt) / 1000)
  return t.transferred / elapsed
}

const statusLabel: Record<string, string> = {
  pending: "waiting for approval",
  active: "transferring",
  paused: "paused",
  verifying: "verifying SHA-256…",
}

export default function ActiveTransfers() {
  const state = useStore()
  const active = state.transfers.filter(
    (t) => t.status === "active" || t.status === "pending" || t.status === "paused" || t.status === "verifying",
  )

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Live transfers</h1>
          <p className="mt-1 text-sm text-slate-400">
            {active.length} in progress · 256 KB chunks
          </p>
        </div>
        <span className="wd-pill border border-white/5 bg-white/[0.03] text-slate-300">
          <HardDrive className="h-3.5 w-3.5 text-cyan-300" /> 10 GB capable
        </span>
      </header>

      {active.length === 0 && (
        <div className="wd-card relative overflow-hidden p-12 text-center">
          <div className="pointer-events-none absolute inset-0 wd-grid-fade opacity-40" />
          <div className="relative">
            <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-500/60" />
            <p className="mt-3 font-medium text-white">All clear</p>
            <p className="mx-auto mt-1 max-w-xs text-sm text-slate-500">
              No active transfers. Start one from Send files.
            </p>
            <button
              onClick={() => (window.location.hash = "send")}
              className="wd-btn wd-btn-primary mt-4 px-4 py-2 text-sm"
            >
              Send files
            </button>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {active.map((t) => {
          const percent = t.size > 0 ? Math.min(100, Math.round((t.transferred / t.size) * 100)) : 0
          const speed = speedOf(t)
          const remaining = speed > 0 && t.size > t.transferred ? (t.size - t.transferred) / speed : 0
          const sending = t.direction === "send"

          return (
            <div key={t.id} className="wd-card p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      sending ? "bg-indigo-500/15 text-indigo-300" : "bg-emerald-500/15 text-emerald-300"
                    }`}
                  >
                    {sending ? (
                      <ArrowUpRight className="h-4 w-4" />
                    ) : (
                      <ArrowDownLeft className="h-4 w-4" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-medium text-white">{t.filename}</p>
                    <p className="text-xs text-slate-500">
                      {sending ? "to" : "from"} {t.peerName}
                    </p>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-sm font-medium text-white">{percent}%</p>
                  <p className="text-[11px] text-slate-500">
                    {formatBytes(t.transferred)} / {formatBytes(t.size)}
                  </p>
                </div>
              </div>

              <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full rounded-full transition-all ${
                    t.status === "verifying"
                      ? "bg-amber-400 animate-pulse"
                      : t.status === "paused"
                        ? "bg-slate-500"
                        : "wd-progress"
                  }`}
                  style={{ width: `${percent}%` }}
                />
              </div>

              <div className="mt-2 flex justify-between text-xs text-slate-400">
                <span>
                  {statusLabel[t.status] ?? t.status}
                  {t.status === "active" ? ` · ETA ${formatEta(remaining)}` : ""}
                </span>
                <span>{t.status === "active" ? formatSpeed(speed) : "—"}</span>
              </div>

              {t.status !== "verifying" && (
                <div className="mt-4 flex gap-2">
                  {sending && t.status === "paused" && (
                    <button
                      onClick={() => store.resume(t.id)}
                      className="wd-btn wd-btn-ghost px-3 py-1.5 text-sm"
                    >
                      <Play className="h-3.5 w-3.5" /> Resume
                    </button>
                  )}
                  {sending && t.status === "active" && (
                    <button
                      onClick={() => store.pause(t.id)}
                      className="wd-btn wd-btn-ghost px-3 py-1.5 text-sm"
                    >
                      <Pause className="h-3.5 w-3.5" /> Pause
                    </button>
                  )}
                  <button
                    onClick={() => store.cancel(t.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-sm text-rose-300 transition hover:bg-rose-500/20"
                  >
                    <StopCircle className="h-3.5 w-3.5" /> Cancel
                  </button>
                </div>
              )}
            </div>
          )
        })}
      </div>

      <div className="wd-card space-y-2 p-4 text-xs text-slate-500">
        <p className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-emerald-500/70" />
          Checksums are compared automatically once both sides finish.
        </p>
        <p className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-amber-500/70" />
          Keep this tab open — closing it cancels in-flight transfers.
        </p>
      </div>
    </div>
  )
}
