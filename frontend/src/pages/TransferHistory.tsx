import {
  History,
  Trash2,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  FileText,
  ShieldCheck,
  ShieldAlert,
  ArrowUpRight,
  ArrowDownLeft,
} from "lucide-react"
import { store, useStore } from "../lib/store"
import { formatBytes, timeAgo } from "../lib/format"

export default function TransferHistory() {
  const state = useStore()
  const rows = state.history

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Transfer history</h1>
          <p className="mt-1 text-sm text-slate-400">
            {rows.length} record{rows.length === 1 ? "" : "s"} stored in this browser
          </p>
        </div>
        <button
          onClick={() => {
            if (rows.length === 0) return
            if (window.confirm("Clear all transfer history? Received files are not deleted.")) {
              store.clearHistory()
            }
          }}
          disabled={rows.length === 0}
          className="wd-btn wd-btn-ghost px-3 py-2 text-sm disabled:opacity-40"
        >
          <Trash2 className="h-4 w-4" /> Clear all
        </button>
      </header>

      <div className="wd-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-white/[0.03] text-xs uppercase tracking-wide text-slate-400">
              <tr>
                <th className="px-4 py-3 text-left font-medium">File</th>
                <th className="px-4 py-3 text-left font-medium">Size</th>
                <th className="px-4 py-3 text-left font-medium">Direction</th>
                <th className="px-4 py-3 text-left font-medium">Status</th>
                <th className="px-4 py-3 text-left font-medium">Checksum</th>
                <th className="px-4 py-3 text-left font-medium">When</th>
                <th className="px-4 py-3 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-16 text-center text-slate-500">
                    <History className="mx-auto mb-2 h-7 w-7 text-slate-600" />
                    No transfers recorded yet.
                  </td>
                </tr>
              )}
              {rows.map((t) => (
                <tr key={t.id} className="border-t border-white/5 transition hover:bg-white/[0.02]">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2 text-slate-200">
                      <FileText className="h-4 w-4 shrink-0 text-slate-500" />
                      <span className="max-w-[200px] truncate">{t.filename}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">{t.peerName}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-400">{formatBytes(t.size)}</td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                      {t.direction === "send" ? (
                        <ArrowUpRight className="h-3.5 w-3.5 text-indigo-400" />
                      ) : (
                        <ArrowDownLeft className="h-3.5 w-3.5 text-emerald-400" />
                      )}
                      {t.direction === "send" ? "Sent" : "Received"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {t.status === "completed" && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" /> completed
                      </span>
                    )}
                    {t.status === "cancelled" && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-500/15 px-2.5 py-1 text-xs text-slate-300">
                        <XCircle className="h-3 w-3" /> cancelled
                      </span>
                    )}
                    {t.status === "rejected" && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2.5 py-1 text-xs text-rose-300">
                        <XCircle className="h-3 w-3" /> rejected
                      </span>
                    )}
                    {t.status === "error" && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-1 text-xs text-amber-300">
                        <AlertTriangle className="h-3 w-3" /> error
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {t.verified === true ? (
                      <span className="inline-flex items-center gap-1 text-xs text-emerald-400">
                        <ShieldCheck className="h-3.5 w-3.5" /> verified
                      </span>
                    ) : t.verified === false ? (
                      <span className="inline-flex items-center gap-1 text-xs text-rose-400">
                        <ShieldAlert className="h-3.5 w-3.5" /> mismatch
                      </span>
                    ) : t.sha256 || t.localSha ? (
                      <span className="text-xs text-slate-500">pending</span>
                    ) : (
                      <span className="text-xs text-slate-600">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {timeAgo(t.finishedAt ?? t.startedAt)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => store.removeHistory(t.id)}
                      className="inline-flex items-center gap-1 rounded-lg p-2 text-slate-500 transition hover:bg-white/5 hover:text-rose-300"
                      title="Remove from history"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {rows.length > 0 && (
        <p className="text-xs text-slate-500">
          History lives in localStorage on this device. Clearing it does not delete received files.
        </p>
      )}
    </div>
  )
}
