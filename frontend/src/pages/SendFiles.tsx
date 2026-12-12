import { useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from "react"
import {
  UploadCloud,
  Send,
  File as FileIcon,
  X,
  ShieldCheck,
  Wifi,
  AlertTriangle,
  HardDrive,
  Check,
  Plus,
  Files,
  ClipboardPaste,
} from "lucide-react"
import { store, useStore } from "../lib/store"
import { formatBytes } from "../lib/format"

const MAX_BYTES = 10 * 1024 * 1024 * 1024

// iOS Safari's Photo Library picker is unreliable when the file input has the
// `multiple` attribute (camera and Files still work, but library returns
// nothing). Dropping `multiple` on iOS fixes it; users can add files one by one.
const isIOS =
  typeof navigator !== "undefined" &&
  (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1))

export default function SendFiles() {
  const state = useStore()
  const [files, setFiles] = useState<File[]>([])
  const [dragging, setDragging] = useState(false)
  const [selected, setSelected] = useState<string[]>([])
  const [flash, setFlash] = useState(false)
  const [pickerIssue, setPickerIssue] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const photoInputRef = useRef<HTMLInputElement>(null)

  const addFiles = (list: FileList | null) => {
    if (!list || !list.length) return
    const incoming = Array.from(list)
    setPickerIssue(false)
    setFiles((prev) => [...prev, ...incoming])
  }

  const onFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target
    const list = input.files
    if (!list || list.length === 0) {
      // iOS fired change with no files — treat like a failed pick.
      setPickerIssue(true)
    } else {
      addFiles(list)
    }
    // Clear on a later tick so iOS can finish handing over the File objects.
    window.setTimeout(() => {
      try {
        input.value = ""
      } catch {
        // ignore
      }
    }, 0)
  }

  // iOS Safari can silently fire `cancel` instead of `change` for the Photo
  // Library picker (a known WebKit bug, usually when Safari's photo temp cache
  // is full). Surface that instead of doing nothing.
  useEffect(() => {
    const els = [inputRef.current, photoInputRef.current].filter(
      (el): el is HTMLInputElement => el !== null,
    )
    if (!els.length) return
    let openedAt = 0
    const markOpen = () => {
      openedAt = Date.now()
    }
    const onCancel = () => {
      // A quick cancel is the user dismissing the sheet. A slow one means iOS
      // tried to export the photo and failed — the signature of the WebKit bug.
      if (isIOS && openedAt && Date.now() - openedAt > 3000) setPickerIssue(true)
    }
    els.forEach((el) => {
      el.addEventListener("click", markOpen)
      el.addEventListener("cancel", onCancel)
    })
    return () =>
      els.forEach((el) => {
        el.removeEventListener("click", markOpen)
        el.removeEventListener("cancel", onCancel)
      })
  }, [])

  const onDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault()
    setDragging(false)
    addFiles(e.dataTransfer.files)
  }

  // iOS Photo Library can fail to deliver files (WebKit bug). Copying a photo
  // in the Photos app and pasting it here bypasses the picker completely.
  const pasteFromClipboard = async () => {
    try {
      if (!navigator.clipboard?.read) {
        setPickerIssue(true)
        return
      }
      const items = await navigator.clipboard.read()
      const picked: File[] = []
      for (const item of items) {
        for (const type of item.types) {
          if (!type.startsWith("image/") && !type.startsWith("video/")) continue
          const blob = await item.getType(type)
          const ext = type.split("/")[1]?.split("+")[0] || "bin"
          picked.push(
            new File([blob], `clipboard-${Date.now()}.${ext}`, { type }),
          )
        }
      }
      if (picked.length) {
        setPickerIssue(false)
        setFiles((prev) => [...prev, ...picked])
      } else {
        setPickerIssue(true)
      }
    } catch {
      setPickerIssue(true)
    }
  }

  const total = files.reduce((sum, f) => sum + f.size, 0)
  const strict = state.settings.p2pOnly
  const targets = useMemo(() => {
    const valid = selected.filter((id) => state.peers.some((p) => p.id === id))
    const allowed = strict ? valid.filter((id) => id.startsWith("direct:")) : valid
    if (allowed.length) return allowed
    const first = strict
      ? state.peers.find((p) => p.transport === "direct")
      : state.peers[0]
    return first ? [first.id] : []  }, [selected, state.peers, strict])

  const toggleTarget = (id: string) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const send = () => {
    if (!files.length || !targets.length) return
    for (const peerId of targets) store.sendFiles(files, peerId)
    setFiles([])
    setFlash(true)
    window.setTimeout(() => {
      setFlash(false)
      window.location.hash = "active"
    }, 500)
  }

  const diskStreaming =
    typeof (window as unknown as { showSaveFilePicker?: unknown }).showSaveFilePicker === "function"

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Send files</h1>
          <p className="mt-1 text-sm text-slate-400">
            Streams directly to nearby devices — no upload step.
          </p>
        </div>
        <span className="wd-pill border border-emerald-400/20 bg-emerald-400/10 text-emerald-300">
          <ShieldCheck className="h-3.5 w-3.5" /> SHA-256 verified
        </span>
      </header>

      {!state.connected && state.peers.every((p) => p.transport !== "direct") && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-400/25 bg-amber-400/10 p-4 text-sm text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          Relay offline — pair directly from Nearby devices to keep sending.
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1.25fr_0.75fr]">
        <div className="space-y-4">
          <label
            htmlFor="wd-file-input"
            onDragOver={(e) => {
              e.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={`group relative block cursor-pointer overflow-hidden rounded-3xl border-2 border-dashed p-8 text-center transition sm:p-10 ${
              dragging
                ? "border-cyan-400/70 bg-cyan-400/10"
                : "border-white/12 bg-white/[0.02] hover:border-indigo-400/50 hover:bg-indigo-500/[0.06]"
            }`}
          >
            <div className="pointer-events-none absolute inset-0 wd-grid-fade opacity-40" />
            <div className="relative">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500/30 to-cyan-400/20 text-cyan-300 ring-1 ring-white/10">
                <UploadCloud className="h-7 w-7" />
              </div>
              <p className="mt-4 font-medium text-white">Drop files here, or tap to browse</p>
              <p className="mt-1 text-sm text-slate-400">
                Any file type · up to <span className="text-slate-200">10 GB</span> per transfer
              </p>
              <span className="mt-4 inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2 text-sm font-medium text-cyan-200">
                <Plus className="h-4 w-4" /> Choose files
              </span>
              {isIOS && (
                <p className="mt-3 text-[11px] text-slate-500">
                  On iPhone/iPad, pick photos from your library one at a time — tap again to add more.
                </p>
              )}
            </div>
            {/* A transparent native input covering the whole zone. Tapping the
                input directly is the most reliable path on iOS Safari, which
                often ignores change events from display:none inputs. */}
            <input
              id="wd-file-input"
              ref={inputRef}
              type="file"
              multiple={!isIOS}
              aria-label="Choose files to send"
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              onChange={onFileChange}
            />
          </label>

          {isIOS && (
            <div className="flex flex-wrap items-center gap-2">
              <label
                htmlFor="wd-photo-input"
                className="relative inline-flex cursor-pointer items-center gap-2 rounded-xl border border-cyan-400/20 bg-cyan-400/[0.06] px-4 py-2 text-sm font-medium text-cyan-200"
              >
                <Files className="h-4 w-4" /> Photos &amp; videos
                <input
                  id="wd-photo-input"
                  ref={photoInputRef}
                  type="file"
                  accept="image/*,video/*"
                  aria-label="Choose photos or videos"
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  onChange={onFileChange}
                />
              </label>
              <button
                onClick={() => void pasteFromClipboard()}
                className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2 text-sm font-medium text-slate-200"
              >
                <ClipboardPaste className="h-4 w-4" /> Paste photo
              </button>
            </div>
          )}

          {pickerIssue && (
            <div className="flex items-start gap-3 rounded-2xl border border-amber-400/25 bg-amber-400/10 p-4 text-sm text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="flex-1">
                <p className="font-medium">Couldn't read that photo from your library.</p>
                <p className="mt-1 text-xs text-amber-200/80">
                  This is a known iOS Safari bug (often when Safari's photo cache is full). Try{" "}
                  <span className="font-semibold">Take Photo</span> or <span className="font-semibold">Choose File</span>{" "}
                  instead, or fix it on the device: Settings → Safari → Clear History and Website Data,
                  then reopen this page.
                </p>
              </div>
              <button
                onClick={() => setPickerIssue(false)}
                className="rounded-lg p-1 text-amber-300/70 transition hover:bg-white/5 hover:text-amber-200"
                aria-label="Dismiss"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {files.length > 0 && (
            <div className="wd-card p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Files className="h-4 w-4 text-indigo-300" />
                  <p className="font-medium text-white">
                    {files.length} file{files.length !== 1 ? "s" : ""}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <p className="text-sm text-slate-400">{formatBytes(total)} total</p>
                  <button
                    onClick={() => setFiles([])}
                    className="text-xs text-slate-500 transition hover:text-rose-300"
                  >
                    Clear all
                  </button>
                </div>
              </div>

              {total > MAX_BYTES && (
                <p className="mt-3 rounded-lg border border-rose-400/25 bg-rose-400/10 px-3 py-2 text-xs text-rose-200">
                  Total exceeds the 10 GB per-transfer guideline. Split the batch for reliability.
                </p>
              )}
              {total > 500 * 1024 * 1024 && (
                <p className="mt-3 rounded-lg border border-amber-400/25 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
                  {diskStreaming
                    ? "Large batch — this browser streams to disk, so it can handle it. Keep the tab open until it finishes."
                    : "Large batch — this browser buffers in memory (Safari / older browsers). Prefer a Chrome receiver under ~500 MB."}
                </p>
              )}

              <ul className="mt-3 max-h-64 space-y-1.5 overflow-y-auto pr-1">
                {files.map((f, i) => (
                  <li
                    key={`${f.name}-${i}-${f.size}`}
                    className="group flex items-center justify-between gap-2 wd-inset rounded-xl px-3 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <FileIcon className="h-4 w-4 shrink-0 text-slate-500" />
                      <span className="truncate text-sm text-slate-200">{f.name}</span>
                      <span className="shrink-0 text-xs text-slate-500">{formatBytes(f.size)}</span>
                    </div>
                    <button
                      onClick={() => setFiles((prev) => prev.filter((_, idx) => idx !== i))}
                      className="rounded-lg p-1 text-slate-600 transition hover:bg-white/5 hover:text-rose-300"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="wd-card p-5">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-white">Send to</label>
              {targets.length > 1 && (
                <span className="wd-pill bg-indigo-500/15 text-indigo-200">
                  {targets.length} devices
                </span>
              )}
            </div>

            {state.peers.length === 0 ? (
              <div className="mt-3 rounded-xl border border-dashed border-white/10 px-3 py-6 text-center">
                <Wifi className="mx-auto h-5 w-5 text-slate-600" />
                <p className="mt-2 text-sm text-slate-400">No devices online</p>
                <p className="text-xs text-slate-600">Open this page on another device first.</p>
                <button
                  onClick={() => (window.location.hash = "devices")}
                  className="wd-btn wd-btn-ghost mt-3 px-3 py-1.5 text-xs"
                >
                  Find devices
                </button>
              </div>
            ) : (
              <div className="mt-3 space-y-1.5">
                {state.peers.map((p) => {
                  const active = targets.includes(p.id)
                  const blocked = strict && p.transport !== "direct"
                  return (
                    <button
                      key={p.id}
                      onClick={() => toggleTarget(p.id)}
                      disabled={blocked}
                      className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition ${
                        blocked
                          ? "cursor-not-allowed border-white/5 bg-white/[0.015] opacity-60"
                          : active
                            ? "border-indigo-400/40 bg-indigo-500/15"
                            : "border-white/5 bg-white/[0.02] hover:bg-white/[0.04]"
                      }`}
                    >
                      <span
                        className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                          active ? "bg-indigo-500/25 text-cyan-200" : "bg-white/5 text-slate-400"
                        }`}
                      >
                        <Wifi className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm text-white">{p.name}</span>
                        <span className="block text-[11px] text-slate-500">
                          {p.transport === "direct"
                            ? "Direct link · end-to-end"
                            : strict
                              ? "Relay only · pair first"
                              : "Same network · via relay"}
                        </span>
                      </span>
                      <span
                        className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                          active
                            ? "border-cyan-300/60 bg-cyan-400/20 text-cyan-200"
                            : "border-white/15 text-transparent"
                        }`}
                      >
                        <Check className="h-3 w-3" />
                      </span>
                    </button>
                  )
                })}
                <p className="pt-1 text-[11px] text-slate-600">
                  {strict
                    ? "Peer-to-peer only is on. Pair via Nearby devices → 6-digit code to unlock a device."
                    : "Tap more than one to broadcast the same files."}
                </p>
                {strict && !state.peers.some((p) => p.transport === "direct") && (
                  <button
                    onClick={() => (window.location.hash = "devices")}
                    className="wd-btn wd-btn-ghost mt-1 w-full px-3 py-2 text-xs"
                  >
                    Pair a device
                  </button>
                )}
              </div>
            )}

            <button
              disabled={files.length === 0 || targets.length === 0}
              onClick={send}
              className="wd-btn wd-btn-primary mt-4 w-full py-3 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {flash ? <Check className="h-4 w-4" /> : <Send className="h-4 w-4" />}
              {flash
                ? "Queued"
                : files.length
                  ? `Send ${files.length} file${files.length === 1 ? "" : "s"}`
                  : "Choose files first"}
            </button>
          </div>

          <div className="wd-card space-y-2.5 p-5 text-xs text-slate-400">
            <p className="flex items-center gap-2">
              <HardDrive className="h-4 w-4 text-cyan-300" />
              {diskStreaming
                ? "This browser writes incoming files straight to disk."
                : "This browser buffers incoming files in memory."}
            </p>
            <p className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              SHA-256 is compared on both ends.
            </p>
            <p className="flex items-center gap-2">
              <Plus className="h-4 w-4 text-indigo-300" />
              The receiver must approve unless auto-accept is on.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
