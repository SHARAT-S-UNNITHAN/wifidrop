import { useEffect, useRef, useState } from "react"
import QRCode from "qrcode"
import jsQR from "jsqr"
import { Link2, Copy, Clipboard, Check, X, Loader2, ShieldCheck, Smartphone, Camera, ScanLine, KeyRound, Image as ImageIcon, Zap } from "lucide-react"
import { store, useStore } from "../lib/store"

function copyText(value: string): Promise<void> {
  if (navigator.clipboard && window.isSecureContext) {
    return navigator.clipboard.writeText(value)
  }
  return new Promise((resolve, reject) => {
    try {
      const area = document.createElement("textarea")
      area.value = value
      area.style.position = "fixed"
      area.style.opacity = "0"
      document.body.appendChild(area)
      area.select()
      const ok = document.execCommand("copy")
      area.remove()
      if (ok) resolve()
      else reject(new Error("copy failed"))
    } catch (error) {
      reject(error)
    }
  })
}

export default function DirectPairing() {
  const state = useStore()
  const pairing = state.pairing
  const [joining, setJoining] = useState(false)
  const [offer, setOffer] = useState("")
  const [answer, setAnswer] = useState("")
  const [qr, setQr] = useState("")
  const [qrError, setQrError] = useState("")
  const [pinQr, setPinQr] = useState("")
  const [copied, setCopied] = useState<"none" | "code">("none")
  const [pinInput, setPinInput] = useState("")
  const [advanced, setAdvanced] = useState(false)

  const [scanning, setScanning] = useState(false)
  const [scanError, setScanError] = useState("")
  const [scanStatus, setScanStatus] = useState("")
  const [torchOn, setTorchOn] = useState(false)
  const [canTorch, setCanTorch] = useState(false)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const frameRef = useRef<number>(0)
  const scanTargetRef = useRef<"offer" | "answer">("offer")
  const scanBusyRef = useRef(false)
  const fileRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (!pairing.code) {
      setQr("")
      setQrError("")
      return
    }
    let active = true
    QRCode.toDataURL(pairing.code, {
      errorCorrectionLevel: "M",
      margin: 4,
      width: 1024,
      color: { dark: "#0b0f14", light: "#ffffff" },
    })
      .then((url) => {
        if (active) {
          setQr(url)
          setQrError("")
        }
      })
      .catch(() => {
        if (active) {
          setQr("")
          setQrError("Code is too long for a QR image — use Copy instead.")
        }
      })
    return () => {
      active = false
    }
  }, [pairing.code])

  // When this device is showing a 6-digit code, also render a QR that carries
  // the room + PIN. Scanning it completes the connection through the relay.
  useEffect(() => {
    if (pairing.mode !== "waiting" || !pairing.pin) {
      setPinQr("")
      return
    }
    let active = true
    try {
      const url = new URL(window.location.href)
      url.searchParams.set("room", state.room)
      url.searchParams.set("pin", pairing.pin)
      url.hash = ""
      QRCode.toDataURL(url.toString(), {
        errorCorrectionLevel: "M",
        margin: 4,
        width: 1024,
        color: { dark: "#0b0f14", light: "#ffffff" },
      })
        .then((data) => {
          if (active) setPinQr(data)
        })
        .catch(() => {
          if (active) setPinQr("")
        })
    } catch {
      setPinQr("")
    }
    return () => {
      active = false
    }
  }, [pairing.mode, pairing.pin, state.room])

  // Deep links are consumed in App so they work from any page.

  const stopScan = () => {
    cancelAnimationFrame(frameRef.current)
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    setScanning(false)
    setTorchOn(false)
    setCanTorch(false)
    scanBusyRef.current = false
  }

  const applyScanResult = (raw: string) => {
    const value = raw.trim()
    if (!value) return
    // Room invite links (opened from the Nearby devices QR/link).
    if (/^https?:\/\//i.test(value)) {
      try {
        const url = new URL(value)
        const room = url.searchParams.get("room")
        const pin = url.searchParams.get("pin")
        if (pin && /^\d{6}$/.test(pin)) {
          setScanStatus("Pairing with the other device…")
          store.joinRoomWithPin(room ?? state.room, pin)
          if (navigator.vibrate) navigator.vibrate(60)
          window.setTimeout(stopScan, 500)
          return
        }
        if (room) {
          store.setRoom(room)
          setScanStatus("Joined room " + room)
          window.setTimeout(stopScan, 700)
          return
        }
      } catch {
        // fall through to code handling
      }
    }
    if (scanTargetRef.current === "answer") setAnswer(value)
    else setOffer(value)
    setScanStatus("QR code read")
    if (navigator.vibrate) navigator.vibrate(60)
    window.setTimeout(stopScan, 350)
  }

  const startScan = async (target: "offer" | "answer" = "offer") => {
    setScanError("")
    setScanStatus("Starting camera…")
    scanTargetRef.current = target
    if (!navigator.mediaDevices?.getUserMedia) {
      setScanError("Camera API unavailable. Open the page over HTTPS to scan QR codes.")
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
          // Continuous autofocus helps dense codes; ignored where unsupported.
          ...({ focusMode: "continuous" } as MediaTrackConstraints),
        },
        audio: false,
      })
      streamRef.current = stream
      const track = stream.getVideoTracks()[0]
      const caps = track?.getCapabilities?.() as (MediaTrackCapabilities & { torch?: boolean }) | undefined
      setCanTorch(Boolean(caps?.torch))
      setScanning(true)
    } catch {
      setScanError("Camera blocked. Phones only allow camera access on HTTPS pages — use Copy/Paste instead.")
    }
  }

  const decodeImage = async (file: File) => {
    setScanError("")
    setScanStatus("Reading image…")
    try {
      const bitmap = await createImageBitmap(file)
      const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height))
      const width = Math.max(1, Math.round(bitmap.width * scale))
      const height = Math.max(1, Math.round(bitmap.height * scale))
      const canvas = document.createElement("canvas")
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext("2d", { willReadFrequently: true })
      if (!ctx) throw new Error("canvas")
      ctx.drawImage(bitmap, 0, 0, width, height)
      const image = ctx.getImageData(0, 0, width, height)
      const result = jsQR(image.data, width, height, { inversionAttempts: "attemptBoth" })
      if (!result?.data) {
        setScanStatus("No QR code found. Try a sharper, larger photo.")
        return
      }
      applyScanResult(result.data)
    } catch {
      setScanStatus("Could not read that image.")
    }
  }

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0]
    if (!track) return
    try {
      await track.applyConstraints({ advanced: [{ torch: !torchOn } as MediaTrackConstraintSet] })
      setTorchOn((v) => !v)
    } catch {
      setCanTorch(false)
    }
  }

  useEffect(() => {
    if (!scanning) return
    const video = videoRef.current
    const stream = streamRef.current
    if (!video || !stream) return

    video.srcObject = stream
    void video.play().catch(() => undefined)

    const canvas = document.createElement("canvas")
    const context = canvas.getContext("2d", { willReadFrequently: true })
    let stopped = false
    let lastScan = 0
    setScanStatus("Looking for a QR code…")

    const Detector = (
      window as unknown as {
        BarcodeDetector?: new (options: { formats: string[] }) => {
          detect: (source: CanvasImageSource) => Promise<{ rawValue: string }[]>
        }
      }
    ).BarcodeDetector
    let detector: { detect: (source: CanvasImageSource) => Promise<{ rawValue: string }[]> } | null =
      null
    if (Detector) {
      try {
        detector = new Detector({ formats: ["qr_code"] })
      } catch {
        detector = null
      }
    }

    const tick = (now: number) => {
      if (stopped) return
      if (!scanBusyRef.current && video.readyState >= 2 && now - lastScan > 90) {
        lastScan = now
        scanBusyRef.current = true
        const finish = (value?: string) => {
          scanBusyRef.current = false
          if (value && !stopped) {
            stopped = true
            applyScanResult(value)
          }
        }
        const fallback = () => {
          if (stopped) return
          const width = video.videoWidth
          const height = video.videoHeight
          if (!context || !width || !height) {
            finish()
            return
          }
          // Focus on the centre square where the guide is drawn; native pixels
          // give dense QR images the best chance of being resolved.
          const side = Math.round(Math.min(width, height) * 0.82)
          const sx = Math.round((width - side) / 2)
          const sy = Math.round((height - side) / 2)
          canvas.width = side
          canvas.height = side
          context.drawImage(video, sx, sy, side, side, 0, 0, side, side)
          const image = context.getImageData(0, 0, side, side)
          const result = jsQR(image.data, side, side, { inversionAttempts: "attemptBoth" })
          finish(result?.data)
        }
        if (detector) {
          detector
            .detect(video)
            .then((codes) => {
              if (codes && codes.length > 0) finish(codes[0].rawValue)
              else fallback()
            })
            .catch(fallback)
        } else {
          fallback()
        }
      }
      frameRef.current = requestAnimationFrame(tick)
    }

    frameRef.current = requestAnimationFrame(tick)
    return () => {
      stopped = true
      cancelAnimationFrame(frameRef.current)
      scanBusyRef.current = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scanning])

  useEffect(() => {
    return () => {
      stopScan()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const doCopy = async (text: string) => {
    try {
      await copyText(text)
      setCopied("code")
      window.setTimeout(() => setCopied("none"), 1500)
    } catch {
      setCopied("none")
    }
  }

  const pasteInto = async (setter: (value: string) => void) => {
    try {
      const text = await navigator.clipboard.readText()
      if (text.trim()) setter(text.trim())
    } catch {
      setScanError("Clipboard read is blocked here — paste with your keyboard instead (Ctrl+V).")
    }
  }

  const reset = () => {
    stopScan()
    setJoining(false)
    setOffer("")
    setAnswer("")
    setPinInput("")
    setAdvanced(false)
    setScanError("")
    store.cancelPairing()
  }

  return (
    <div className="wd-card p-5">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-300">
          <Link2 className="h-5 w-5" />
        </div>
        <div>
          <p className="font-semibold text-white">Connect devices</p>
          <p className="text-sm text-slate-400">
            Pair instantly with a 6-digit code, or use the long code / QR if no backend is running.
          </p>
        </div>
      </div>

      {pairing.error && (
        <p className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
          {pairing.error}
        </p>
      )}
      {scanError && (
        <p className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">
          {scanError}
        </p>
      )}

      {pairing.mode === "idle" && !joining && (
        <div className="mt-4 space-y-3">
          <div className="wd-inset rounded-xl p-4">
            <p className="flex items-center gap-2 text-sm font-medium text-white">
              <KeyRound className="h-4 w-4 text-cyan-300" /> Pair with a 6-digit code
            </p>
            <p className="mt-1 text-xs text-slate-400">
              On one device choose <span className="text-slate-300">Show a 6-digit code</span>; on the
              other, <span className="text-slate-300">Scan QR</span> to connect instantly, or type the
              code. No copy/paste.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                onClick={() => void store.createPinInvite()}
                className="wd-btn wd-btn-primary px-4 py-2 text-sm"
              >
                Show a 6-digit code
              </button>
              <button
                onClick={() => setJoining(true)}
                className="wd-btn wd-btn-ghost px-4 py-2 text-sm"
              >
                Enter a 6-digit code
              </button>
              <button
                onClick={() => void startScan("offer")}
                className="wd-btn wd-btn-ghost inline-flex items-center gap-1.5 px-4 py-2 text-sm"
              >
                <Camera className="h-4 w-4" /> Scan QR
              </button>
            </div>
          </div>
          <button
            onClick={() => setAdvanced(true)}
            className="text-xs text-gray-500 underline-offset-2 hover:text-gray-300 hover:underline"
          >
            No relay available? Pair offline with QR or a long code
          </button>
        </div>
      )}

      {pairing.mode === "idle" && joining && (
        <div className="mt-4 space-y-3">
          <label className="text-sm text-gray-300">Enter the 6-digit code from the other device</label>
          <input
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value.replace(/\D/g, "").slice(0, 6))}
            inputMode="numeric"
            placeholder="000000"
            className="wd-inset w-full rounded-lg p-4 text-center font-mono text-2xl tracking-[0.5em] text-white outline-none focus:border-cyan-500/60"
          />
          <div className="flex gap-2">
            <button
              onClick={() => store.joinByPin(pinInput)}
              disabled={pinInput.length !== 6}
              className="rounded-lg bg-cyan-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-cyan-500 disabled:opacity-40"
            >
              Connect
            </button>
            <button
              onClick={() => {
                setJoining(false)
                setPinInput("")
              }}
              className="rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-sm text-white transition hover:bg-white/10"
            >
              Back
            </button>
          </div>
        </div>
      )}

      {advanced && pairing.mode === "idle" && (
        <div className="mt-4 space-y-3 wd-inset rounded-lg p-3">
          <p className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-[11px] leading-relaxed text-slate-400">
            Only needed when the relay is unreachable. With cameras on both devices you just scan
            each other's QR — nothing to copy. The text box is a fallback for devices without a
            camera.
          </p>
          <div className="flex items-center justify-between gap-2">
            <label className="text-sm text-gray-300">Long code / QR</label>
            <div className="flex items-center gap-2">
              <button
                onClick={() => void startScan("offer")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-white transition hover:bg-white/10"
              >
                <Camera className="h-3.5 w-3.5" /> Scan QR
              </button>
              <button
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-white transition hover:bg-white/10"
              >
                <ImageIcon className="h-3.5 w-3.5" /> Image
              </button>
              <button
                onClick={() => void pasteInto(setOffer)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-white transition hover:bg-white/10"
              >
                <Clipboard className="h-3.5 w-3.5" /> Paste
              </button>
            </div>
          </div>
          <textarea
            value={offer}
            onChange={(e) => setOffer(e.target.value)}
            rows={3}
            placeholder="Paste the invite code, or use Scan QR / Paste"
            className="wd-inset w-full rounded-lg p-3 font-mono text-[11px] text-gray-200 outline-none focus:border-cyan-500/60"
          />
          <div className="flex gap-2">
            <button
              onClick={() => void store.createInvite()}
              className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-sm text-white transition hover:bg-white/10"
            >
              Create long invite
            </button>
            <button
              onClick={() => void store.joinWithInvite(offer)}
              disabled={!offer.trim()}
              className="rounded-lg bg-cyan-600 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-cyan-500 disabled:opacity-40"
            >
              Join with long code
            </button>
            <button
              onClick={() => {
                setAdvanced(false)
                setOffer("")
              }}
              className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-sm text-white transition hover:bg-white/10"
            >
              Hide
            </button>
          </div>
        </div>
      )}

      {(pairing.mode === "waiting" || pairing.mode === "joining") && (
        <div className="mt-4 space-y-3">
          <p className="text-sm text-gray-300">
            {pairing.mode === "waiting"
              ? "Let the other device scan this, or type the 6-digit code:"
              : "Connecting with the 6-digit code…"}
          </p>
          {pairing.mode === "waiting" && pinQr && (
            <div className="mx-auto w-full max-w-[260px] text-center">
              <img src={pinQr} alt="Pairing QR code" className="w-full rounded-xl bg-white p-3" />
              <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
                On the other device: Connect devices → Scan QR. It joins and connects automatically —
                nothing to paste back.
              </p>
            </div>
          )}
          <p className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 py-4 text-center font-mono text-3xl tracking-[0.4em] text-cyan-300">
            {pairing.pin}
          </p>
          <p className="inline-flex items-center gap-2 text-xs text-gray-400">
            <Loader2 className="h-4 w-4 animate-spin" />
            {pairing.mode === "waiting" ? "Waiting for the other device…" : "Establishing the connection…"}
          </p>
          <button
            onClick={reset}
            className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-sm text-white transition hover:bg-white/10"
          >
            Cancel
          </button>
        </div>
      )}

      {pairing.mode === "invite" && (
        <div className="mt-4 space-y-4">
          <p className="text-sm text-gray-300">
            1. On the other device tap <span className="text-white">Scan QR</span> and point it here.
            Or copy this code and choose <span className="text-white">Join with code</span> there.
          </p>
          <div className="flex flex-col gap-4 sm:flex-row">
            {qr && (
              <div className="mx-auto w-full max-w-[300px] shrink-0 text-center">
                <img src={qr} alt="Invite QR code" className="w-full rounded-xl bg-white p-3" />
                <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
                  Raise this screen's brightness and let the other camera fill its frame with the
                  code.
                </p>
              </div>
            )}
            <div className="min-w-0 flex-1">
              <textarea
                readOnly
                value={pairing.code}
                rows={4}
                className="wd-inset w-full rounded-lg p-2 font-mono text-[9px] text-gray-300"
              />
              <button
                onClick={() => void doCopy(pairing.code)}
                className="mt-2 inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-sm text-white transition hover:bg-white/10"
              >
                {copied === "code" ? <Check className="h-4 w-4 text-green-400" /> : <Copy className="h-4 w-4" />}
                {copied === "code" ? "Copied" : "Copy invite"}
              </button>
              <p className="mt-2 text-xs text-gray-400">Pin: <strong>{pairing.pin}</strong></p>
            </div>
          </div>

          <p className="text-sm text-gray-300">
            2. Now <span className="text-white">scan the answer QR</span> the other device shows.
            This PC needs a webcam to scan it.
          </p>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              onClick={() => void startScan("answer")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-white transition hover:bg-white/10"
            >
              <Camera className="h-3.5 w-3.5" /> Scan QR
            </button>
            <button
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-white transition hover:bg-white/10"
            >
              <ImageIcon className="h-3.5 w-3.5" /> Image
            </button>
            <button
              onClick={() => void pasteInto(setAnswer)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-white transition hover:bg-white/10"
            >
              <Clipboard className="h-3.5 w-3.5" /> Paste
            </button>
          </div>
          <textarea
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            rows={3}
            placeholder="Answer code from the other device, or use Paste / Scan QR"
            className="wd-inset w-full rounded-lg p-2 font-mono text-[11px] text-gray-200 outline-none focus:border-cyan-500/60"
          />
          <div className="flex gap-2">
            <button
              onClick={() => void store.completeInvite(answer)}
              disabled={!answer.trim()}
              className="rounded-lg bg-cyan-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-cyan-500 disabled:opacity-40"
            >
              Connect
            </button>
            <button
              onClick={reset}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-sm text-white transition hover:bg-white/10"
            >
              <X className="h-4 w-4" /> Cancel
            </button>
          </div>
          {qrError && <p className="text-xs text-amber-300">{qrError}</p>}
        </div>
      )}

      {pairing.mode === "answer" && (
        <div className="mt-4 space-y-3">
          <p className="text-sm text-gray-300">
            Show this to the first device so it can scan it. If that device has no camera, tap{" "}
            <span className="text-white">Copy answer</span>, send it to that device any way you
            like (for example message it to yourself), then use <span className="text-white">Paste</span>{" "}
            there.
          </p>
          {qr && (
            <div className="mx-auto w-full max-w-[300px] text-center">
              <img src={qr} alt="Answer QR code" className="w-full rounded-xl bg-white p-3" />
              <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
                Show this to the other device's camera. Increase brightness if it struggles.
              </p>
            </div>
          )}
          <textarea
            readOnly
            value={pairing.code}
            rows={3}
            className="wd-inset w-full rounded-lg p-2 font-mono text-[9px] text-gray-300"
          />
          <div className="flex gap-2">
            <button
              onClick={() => void doCopy(pairing.code)}
              className="inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-cyan-500"
            >
              {copied === "code" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied === "code" ? "Copied" : "Copy answer"}
            </button>
            <button
              onClick={reset}
              className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-sm text-white transition hover:bg-white/10"
            >
              Cancel
            </button>
          </div>
          {qrError && <p className="text-xs text-amber-300">{qrError}</p>}
        </div>
      )}

      {pairing.mode === "connecting" && (
        <p className="mt-4 inline-flex items-center gap-2 text-sm text-gray-300">
          <Loader2 className="h-4 w-4 animate-spin" /> Establishing a direct connection…
        </p>
      )}

      {pairing.mode === "connected" && (
        <div className="mt-4 space-y-2">
          <p className="inline-flex items-center gap-2 text-sm text-green-400">
            <ShieldCheck className="h-4 w-4" /> Direct link established
          </p>
          <p className="text-xs text-gray-500">
            Files are now sent browser-to-browser. Pick this peer in Send Files.
          </p>
          <button
            onClick={() => store.hidePairing()}
            className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-sm text-white transition hover:bg-white/10"
          >
            Done
          </button>
        </div>
      )}

      <p className="mt-4 flex items-start gap-2 text-xs text-gray-500">
        <Smartphone className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        On phones, use Copy/Paste — or scan the QR in-site when the app is served over HTTPS.
      </p>

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) void decodeImage(file)
          e.target.value = ""
        }}
      />

      {scanning && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/90 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-white/15 bg-gray-900 shadow-2xl">
            <div className="flex items-center justify-between px-4 py-3">
              <p className="inline-flex items-center gap-2 text-sm font-medium text-white">
                <ScanLine className="h-4 w-4 text-cyan-400" /> Scan the QR code
              </p>
              <button
                onClick={stopScan}
                aria-label="Close scanner"
                className="rounded-lg p-1.5 text-gray-400 transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative bg-black">
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                className="h-[320px] w-full bg-black object-cover"
              />
              {/* centre guide */}
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="relative h-[74%] w-[74%] max-w-[280px] rounded-2xl border-2 border-white/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]">
                  <span className="absolute -left-0.5 -top-0.5 h-6 w-6 rounded-tl-xl border-l-4 border-t-4 border-cyan-400" />
                  <span className="absolute -right-0.5 -top-0.5 h-6 w-6 rounded-tr-xl border-r-4 border-t-4 border-cyan-400" />
                  <span className="absolute -bottom-0.5 -left-0.5 h-6 w-6 rounded-bl-xl border-b-4 border-l-4 border-cyan-400" />
                  <span className="absolute -bottom-0.5 -right-0.5 h-6 w-6 rounded-br-xl border-b-4 border-r-4 border-cyan-400" />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 px-4 py-3">
              <p className="min-w-0 flex-1 text-xs text-gray-400">{scanStatus || "Point the camera at the QR code."}</p>
              <div className="flex shrink-0 items-center gap-2">
                {canTorch && (
                  <button
                    onClick={() => void toggleTorch()}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs transition ${
                      torchOn
                        ? "border-amber-400/50 bg-amber-400/15 text-amber-200"
                        : "border-white/15 bg-white/5 text-white hover:bg-white/10"
                    }`}
                  >
                    <Zap className="h-3.5 w-3.5" /> {torchOn ? "On" : "Light"}
                  </button>
                )}
                <button
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-white transition hover:bg-white/10"
                >
                  <ImageIcon className="h-3.5 w-3.5" /> Image
                </button>
              </div>
            </div>
            <p className="px-4 pb-3 text-center text-[11px] leading-relaxed text-gray-500">
              Fill the frame with the code and hold steady. If it still won't read, use Image to
              pick a photo of the code.
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
