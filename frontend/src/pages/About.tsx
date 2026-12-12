import {
  ShieldCheck,
  Zap,
  Wifi,
  HardDrive,
  Smartphone,
  Laptop,
  Camera,
  CloudOff,
  Heart,
  Server,
  KeyRound,
  Sparkles,
} from "lucide-react"

const features = [
  {
    icon: Zap,
    title: "LAN-speed transfers",
    text: "Bytes travel straight between devices on your Wi-Fi. No upload, no cloud round-trip.",
  },
  {
    icon: HardDrive,
    title: "Up to 10 GB per file",
    text: "Chromium browsers stream straight to disk, so huge files never have to fit in memory.",
  },
  {
    icon: ShieldCheck,
    title: "SHA-256 verified",
    text: "Both sides hash the file and compare fingerprints, so you know it arrived intact.",
  },
  {
    icon: KeyRound,
    title: "6-digit pairing",
    text: "Type a short PIN on the other device. No long tokens or account required.",
  },
  {
    icon: Camera,
    title: "QR scanning",
    text: "Scan a pairing code in-site. Works on any HTTPS origin, including mobile Safari.",
  },
  {
    icon: CloudOff,
    title: "No cloud, no accounts",
    text: "By default, file bytes and text only travel through a direct encrypted WebRTC link. The relay helps devices find each other, never stores files.",
  },
]

export default function About() {
  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <header className="wd-rise">
        <p className="wd-pill border border-indigo-400/25 bg-indigo-400/10 text-indigo-200">
          About WiFiDrop
        </p>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
          AirDrop-style sharing for <span className="wd-gradient-text">every device</span>
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-400 sm:text-base">
          WiFiDrop moves files and text between phones and computers on the same Wi-Fi. A fast,
          focused interface pairs your devices in seconds, then file bytes travel over a direct,
          encrypted device-to-device link — no upload and no cloud round-trip.
        </p>
      </header>

      <section className="grid gap-4 sm:grid-cols-2">
        {features.map((f) => (
          <div key={f.title} className="wd-card wd-card-hover p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-300">
              <f.icon className="h-5 w-5" />
            </div>
            <p className="mt-3 font-semibold text-white">{f.title}</p>
            <p className="mt-1 text-sm leading-relaxed text-slate-400">{f.text}</p>
          </div>
        ))}
      </section>

      <section className="wd-card p-6">
        <h2 className="text-lg font-semibold text-white">Platform notes</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div className="wd-inset rounded-xl p-4">
            <Laptop className="h-5 w-5 text-cyan-300" />
            <p className="mt-2 text-sm font-medium text-white">Desktop / Chrome</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              Full support. Disk streaming makes 10 GB transfers practical.
            </p>
          </div>
          <div className="wd-inset rounded-xl p-4">
            <Smartphone className="h-5 w-5 text-emerald-300" />
            <p className="mt-2 text-sm font-medium text-white">Android Chrome</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              Disk streaming available. Best mobile experience for large files.
            </p>
          </div>
          <div className="wd-inset rounded-xl p-4">
            <Wifi className="h-5 w-5 text-amber-300" />
            <p className="mt-2 text-sm font-medium text-white">iOS / Safari</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              Works well for normal files. The Save Picker API is unavailable, so very large
              transfers fall back to memory.
            </p>
          </div>
        </div>
      </section>

      <section className="wd-card p-6">
        <h2 className="text-lg font-semibold text-white">How it works</h2>
        <ol className="mt-4 space-y-3 text-sm text-slate-400">
          {[
            "Both devices open the same WiFiDrop URL on the same Wi-Fi network.",
            "The backend lists them as peers, or you pair directly with a 6-digit PIN.",
            "Sending asks the other device for approval, then streams 256 KB chunks.",
            "Each side hashes the file while receiving and compares SHA-256 fingerprints.",
          ].map((step, i) => (
            <li key={step} className="flex gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-500/20 text-xs font-semibold text-indigo-200">
                {i + 1}
              </span>
              <span className="leading-relaxed">{step}</span>
            </li>
          ))}
        </ol>
        <div className="mt-5 flex items-start gap-3 wd-inset rounded-xl p-4 text-xs leading-relaxed text-slate-400">
          <Server className="mt-0.5 h-4 w-4 shrink-0 text-violet-300" />
          <p>
            The relay only helps devices discover each other and exchange pairing messages. With
            peer-to-peer only on (the default), file bytes and text never pass through it or any
            other server.
          </p>
        </div>
      </section>

      <section className="wd-card relative overflow-hidden p-8 text-center">
        <div className="pointer-events-none absolute -top-24 left-1/2 h-48 w-48 -translate-x-1/2 rounded-full bg-indigo-500/30 blur-3xl" />
        <div className="relative">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-rose-300">
            <Heart className="h-6 w-6" />
          </div>
          <p className="mt-4 text-xs uppercase tracking-[0.28em] text-indigo-200/80">Credits</p>
          <h2 className="mt-2 text-2xl font-semibold text-white">By Sharat S Unnithan</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-300">
            Designed and built from scratch — the transfer engine, pairing flow, and this interface.
          </p>
          <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/5 px-3 py-1 text-xs text-slate-300">
            <Sparkles className="h-3.5 w-3.5" /> WiFiDrop · v1.0
          </p>
        </div>
      </section>
    </div>
  )
}
