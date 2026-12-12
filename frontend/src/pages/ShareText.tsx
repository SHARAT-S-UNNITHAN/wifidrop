import { useEffect, useMemo, useState } from "react"
import {
  Clipboard,
  Send,
  Copy,
  Check,
  Trash2,
  Wifi,
  ArrowUpRight,
  ArrowDownLeft,
  Sparkles,
} from "lucide-react"
import { store, useStore } from "../lib/store"
import { timeAgo } from "../lib/format"

export default function ShareText() {
  const state = useStore()
  const [text, setText] = useState("")
  const [selected, setSelected] = useState<string[]>([])
  const [copiedId, setCopiedId] = useState("")
  const [flash, setFlash] = useState(false)

  const peers = state.peers
  const strict = state.settings.p2pOnly
  const targets = useMemo(() => {
    const valid = selected.filter((id) => peers.some((p) => p.id === id))
    const allowed = strict ? valid.filter((id) => id.startsWith("direct:")) : valid
    if (allowed.length) return allowed
    const first = strict ? peers.find((p) => p.transport === "direct") : peers[0]
    return first ? [first.id] : []
  }, [selected, peers, strict])

  useEffect(() => {
    if (!peers.length) setSelected([])
  }, [peers])

  const toggle = (id: string) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const share = () => {
    if (!text.trim() || !targets.length) return
    store.sendText(text, targets)
    setText("")
    setFlash(true)
    window.setTimeout(() => setFlash(false), 1600)
  }

  const pasteFromClipboard = async () => {
    try {
      const value = await navigator.clipboard.readText()
      if (value) setText(value)
    } catch {
      // Clipboard read requires permission / HTTPS; the user can paste manually.
    }
  }

  const copy = async (id: string, value: string) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(value)
      } else {
        const area = document.createElement("textarea")
        area.value = value
        document.body.appendChild(area)
        area.select()
        document.execCommand("copy")
        area.remove()
      }
      setCopiedId(id)
      window.setTimeout(() => setCopiedId(""), 1400)
    } catch {
      setCopiedId("")
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Share text &amp; clipboard</h1>
          <p className="mt-1 text-sm text-slate-400">
            Beam links, codes, or notes instantly — nothing types over again.
          </p>
        </div>
        <span className="wd-pill border border-white/5 bg-white/[0.03] text-slate-300">
          <Sparkles className="h-3.5 w-3.5 text-amber-300" /> Instant
        </span>
      </header>

      <section className="wd-card p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <label className="text-sm font-medium text-white">Message</label>
          <button
            onClick={() => void pasteFromClipboard()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/5 bg-white/[0.03] px-2.5 py-1 text-xs text-slate-300 transition hover:bg-white/10"
          >
            <Clipboard className="h-3.5 w-3.5" /> Paste
          </button>
        </div>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === "Enter") share()
          }}
          rows={5}
          placeholder="Paste a link, a verification code, an address…"
          className="wd-input mt-2 resize-y font-mono text-sm"
        />
        <div className="mt-1 text-xs text-slate-500">Ctrl / ⌘ + Enter to send</div>

        <div className="mt-5">
          <p className="text-sm font-medium text-white">Send to</p>
          {peers.length === 0 ? (
            <div className="mt-2 flex items-center gap-2 rounded-xl border border-dashed border-white/10 px-3 py-3 text-sm text-slate-500">
              <Wifi className="h-4 w-4" /> No devices online yet.
            </div>
          ) : (
            <div className="mt-2 flex flex-wrap gap-2">
              {peers.map((p) => {
                const active = targets.includes(p.id)
                const blocked = strict && p.transport !== "direct"
                return (
                  <button
                    key={p.id}
                    onClick={() => toggle(p.id)}
                    disabled={blocked}
                    className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition ${
                      blocked
                        ? "cursor-not-allowed border-white/5 bg-white/[0.015] text-slate-500 opacity-70"
                        : active
                          ? "border-indigo-400/50 bg-indigo-500/20 text-white"
                          : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${active ? "bg-cyan-300" : "bg-slate-500"}`}
                    />
                    {p.name}
                    {blocked && <span className="text-[10px]">pair first</span>}
                  </button>
                )
              })}
            </div>
          )}
        </div>

        <div className="mt-5 flex items-center justify-between gap-3">
          <p className="text-xs text-slate-500">
            {targets.length
              ? `Sending to ${targets.length} device${targets.length === 1 ? "" : "s"}`
              : strict
                ? "Pair a device first (peer-to-peer only)"
                : "Select a device first"}
          </p>
          <button
            onClick={share}
            disabled={!text.trim() || targets.length === 0}
            className="wd-btn wd-btn-primary disabled:cursor-not-allowed disabled:opacity-40"
          >
            {flash ? <Check className="h-4 w-4" /> : <Send className="h-4 w-4" />}
            {flash ? "Sent" : "Send text"}
          </button>
        </div>
      </section>

      <section className="wd-card p-5 sm:p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-white">Recent clipboard</h2>
          {state.sharedTexts.length > 0 && (
            <button
              onClick={() => {
                if (window.confirm("Clear shared text? Files are not affected.")) store.clearSharedTexts()
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/5 bg-white/[0.03] px-2.5 py-1 text-xs text-slate-300 transition hover:bg-white/10"
            >
              <Trash2 className="h-3.5 w-3.5" /> Clear
            </button>
          )}
        </div>

        {state.sharedTexts.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-white/10 p-8 text-center">
            <Clipboard className="mx-auto h-7 w-7 text-slate-600" />
            <p className="mt-2 text-sm text-slate-400">Shared text will appear here.</p>
          </div>
        ) : (
          <ul className="mt-4 space-y-2">
            {state.sharedTexts.map((item) => (
              <li key={item.id} className="wd-inset rounded-xl p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs text-slate-500">
                      {item.direction === "sent" ? (
                        <ArrowUpRight className="h-3.5 w-3.5 text-indigo-300" />
                      ) : (
                        <ArrowDownLeft className="h-3.5 w-3.5 text-emerald-300" />
                      )}
                      {item.direction === "sent" ? "to" : "from"} {item.peerName} · {timeAgo(item.at)}
                    </div>
                    <p className="mt-1 break-words whitespace-pre-wrap font-mono text-sm text-slate-200">
                      {item.text}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button
                      onClick={() => void copy(item.id, item.text)}
                      title="Copy"
                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
                    >
                      {copiedId === item.id ? (
                        <Check className="h-4 w-4 text-emerald-400" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </button>
                    <button
                      onClick={() => store.removeSharedText(item.id)}
                      title="Remove"
                      className="rounded-lg p-1.5 text-slate-500 transition hover:bg-white/10 hover:text-rose-300"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
