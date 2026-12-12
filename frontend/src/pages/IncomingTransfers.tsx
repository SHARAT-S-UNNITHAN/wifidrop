import { Check, XCircle, FileDown, Inbox, Clock, ShieldCheck } from "lucide-react"
import { store, useStore } from "../lib/store"
import { formatBytes, timeAgo } from "../lib/format"

export default function IncomingTransfers() {
  const state = useStore()
  const pending = state.transfers.filter((t) => t.direction === "receive" && t.status === "pending")
  const recent = state.history
    .filter((t) => t.direction === "receive" && (t.status === "completed" || t.status === "rejected" || t.status === "cancelled"))
    .slice(0, 8)

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-white">Incoming</h1>
        <p className="mt-1 text-sm text-slate-400">
          Nothing is written to disk until you accept.
        </p>
      </header>

      <section className="wd-card p-5 sm:p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-300">
              <Inbox className="h-5 w-5" />
            </div>
            <div>
              <p className="font-semibold text-white">Pending requests</p>
              <p className="text-xs text-slate-500">
                {pending.length} waiting for your approval
              </p>
            </div>
          </div>
          {pending.length > 0 && (
            <span className="wd-pill bg-amber-500/15 text-amber-200">{pending.length} new</span>
          )}
        </div>

        <div className="mt-4 space-y-2.5">
          {pending.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/10 p-8 text-center">
              <Clock className="mx-auto h-7 w-7 text-slate-600" />
              <p className="mt-2 text-sm text-slate-400">No pending transfers right now.</p>
              <p className="text-xs text-slate-600">Requests will show up here instantly.</p>
            </div>
          ) : (
            pending.map((t) => (
              <div
                key={t.id}
                className="flex flex-wrap items-center justify-between gap-3 wd-inset rounded-2xl p-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
                    <FileDown className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-medium text-white">{t.filename}</p>
                    <p className="text-xs text-slate-400">
                      {formatBytes(t.size)} · from {t.peerName}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => void store.accept(t.id)}
                    className="wd-btn wd-btn-primary px-3.5 py-1.5 text-sm"
                  >
                    <Check className="h-4 w-4" /> Accept
                  </button>
                  <button
                    onClick={() => store.reject(t.id)}
                    className="wd-btn wd-btn-ghost px-3.5 py-1.5 text-sm"
                  >
                    <XCircle className="h-4 w-4" /> Reject
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      <section className="wd-card p-5 sm:p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-white">Recent incoming</h2>
          <button
            onClick={() => (window.location.hash = "history")}
            className="text-xs text-slate-400 transition hover:text-white"
          >
            View all
          </button>
        </div>
        {recent.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">Nothing yet.</p>
        ) : (
          <ul className="mt-3 space-y-1.5">
            {recent.map((t) => (
              <li
                key={t.id}
                className="flex items-center justify-between gap-3 rounded-xl px-2 py-2 transition hover:bg-white/5"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  {t.status === "completed" ? (
                    <Check className="h-4 w-4 shrink-0 text-emerald-400" />
                  ) : (
                    <XCircle className="h-4 w-4 shrink-0 text-rose-400" />
                  )}
                  <span className="truncate text-sm text-slate-200">{t.filename}</span>
                  <span className="shrink-0 text-xs text-slate-500">{formatBytes(t.size)}</span>
                </div>
                <span className="flex shrink-0 items-center gap-1.5 text-xs text-slate-500">
                  {t.verified && <ShieldCheck className="h-3.5 w-3.5 text-emerald-500/70" />}
                  {t.status === "completed" ? "Saved" : t.status} · {timeAgo(t.finishedAt ?? t.startedAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="text-xs text-slate-500">
        Accepted files are saved through your browser's save prompt. Turn on auto-accept in
        Settings for trusted networks.
      </p>
    </div>
  )
}
