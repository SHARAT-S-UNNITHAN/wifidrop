import { useEffect, useState } from "react"
import {
  Activity,
  Inbox,
  Info,
  LayoutDashboard,
  Send,
  Settings as SettingsIcon,
  Clipboard,
  History,
  Radar,
  WifiOff,
  Wifi,
} from "lucide-react"

import Dashboard from "./pages/Dashboard"
import NearbyDevices from "./pages/NearbyDevices"
import SendFiles from "./pages/SendFiles"
import ShareText from "./pages/ShareText"
import IncomingTransfers from "./pages/IncomingTransfers"
import ActiveTransfers from "./pages/ActiveTransfers"
import TransferHistory from "./pages/TransferHistory"
import SettingsPage from "./pages/Settings"
import About from "./pages/About"
import { store, useStore } from "./lib/store"
import Logo from "./components/Logo"

const pages = {
  dashboard: Dashboard,
  devices: NearbyDevices,
  send: SendFiles,
  text: ShareText,
  incoming: IncomingTransfers,
  active: ActiveTransfers,
  history: TransferHistory,
  settings: SettingsPage,
  about: About,
} as const

type PageKey = keyof typeof pages

const navLinks: { key: PageKey; title: string; icon: typeof Send }[] = [
  { key: "dashboard", title: "Overview", icon: LayoutDashboard },
  { key: "devices", title: "Nearby devices", icon: Radar },
  { key: "send", title: "Send files", icon: Send },
  { key: "text", title: "Share text", icon: Clipboard },
  { key: "active", title: "Live transfers", icon: Activity },
  { key: "incoming", title: "Incoming", icon: Inbox },
  { key: "history", title: "History", icon: History },
  { key: "settings", title: "Settings", icon: SettingsIcon },
  { key: "about", title: "About & credits", icon: Info },
]

function isPageKey(value: string): value is PageKey {
  return Object.prototype.hasOwnProperty.call(pages, value)
}

function readHash(): PageKey {
  const raw = window.location.hash.replace(/^#\/?/, "")
  return isPageKey(raw) ? raw : "dashboard"
}

export default function App() {
  const state = useStore()
  const [active, setActive] = useState<PageKey>(readHash)

  useEffect(() => {
    store.connect()
    void store.checkStatus()
    const timer = window.setInterval(() => void store.checkStatus(), 15000)
    // A QR scanned by the phone's normal camera opens `?room=…&pin=…`.
    // Join automatically and jump to Nearby devices.
    try {
      const url = new URL(window.location.href)
      const pin = url.searchParams.get("pin")
      const room = url.searchParams.get("room")
      if (pin && /^\d{6}$/.test(pin)) {
        url.searchParams.delete("pin")
        window.history.replaceState({}, "", url.toString())
        window.location.hash = "devices"
        setActive("devices")
        store.joinRoomWithPin(room ?? state.room, pin)
      }
    } catch {
      // ignore malformed URLs
    }
    return () => window.clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const onHashChange = () => setActive(readHash())
    window.addEventListener("hashchange", onHashChange)
    return () => window.removeEventListener("hashchange", onHashChange)
  }, [])

  const go = (key: PageKey) => {
    window.location.hash = key
    setActive(key)
  }

  const ActiveComponent = pages[active]
  const pendingIncoming = state.transfers.filter(
    (t) => t.direction === "receive" && t.status === "pending",
  ).length
  const liveCount = state.transfers.filter(
    (t) => t.status === "active" || t.status === "paused" || t.status === "verifying",
  ).length

  const badgeFor = (key: PageKey): number => {
    if (key === "incoming") return pendingIncoming
    if (key === "active") return liveCount
    return 0
  }

  return (
    <div className="min-h-screen text-slate-100">
      {state.paused && (
        <div className="fixed inset-x-0 top-0 z-50 flex items-center justify-center gap-2 bg-amber-500/15 px-4 py-2 text-center text-xs text-amber-200 backdrop-blur-sm">
          <WifiOff className="h-4 w-4 shrink-0" />
          <span>
            <span className="font-semibold">Relay paused.</span> {state.pausedMessage} Directly paired
            devices can still transfer — file bytes never touch the relay.
          </span>
        </div>
      )}
      {/* Desktop sidebar */}
      <aside className="wd-panel fixed inset-y-0 left-0 z-30 hidden w-[264px] flex-col px-4 py-6 lg:flex">
        <button
          onClick={() => go("dashboard")}
          className="group flex items-center gap-3 rounded-2xl px-2 text-left"
        >
          <span className="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-[#141a22] shadow-[6px_6px_14px_rgba(0,0,0,0.55),-4px_-4px_10px_rgba(255,255,255,0.06)]">
            <Logo size={34} />
            <span className="absolute inset-0 rounded-2xl ring-1 ring-white/10" />
          </span>
          <span>
            <span className="block text-lg font-semibold tracking-tight text-white">WiFiDrop</span>
            <span className="block text-[11px] uppercase tracking-[0.22em] text-slate-500">
              Local sharing
            </span>
          </span>
        </button>

        <nav className="mt-8 flex-1 space-y-1">
          {navLinks.map((link) => {
            const badge = badgeFor(link.key)
            const isActive = active === link.key
            return (
              <button
                key={link.key}
                onClick={() => go(link.key)}
                className={`group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${
                  isActive
                    ? "wd-inset text-white"
                    : "text-slate-400 hover:bg-white/[0.03] hover:text-white"
                }`}
              >
                {isActive && (
                  <span className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-gradient-to-b from-indigo-400 to-cyan-300" />
                )}
                <link.icon
                  className={`h-[18px] w-[18px] ${isActive ? "text-cyan-300" : "text-slate-500 group-hover:text-slate-300"}`}
                />
                <span className="flex-1 text-left">{link.title}</span>
                {badge > 0 && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-semibold text-white">
                    {badge}
                  </span>
                )}
              </button>
            )
          })}
        </nav>

        <div className="mt-6 rounded-2xl wd-inset p-4">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            {state.connected ? (
              <Wifi className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <WifiOff className="h-3.5 w-3.5 text-rose-400" />
            )}
            <span className={state.connected ? "text-emerald-300" : "text-rose-300"}>
              {state.connected ? "Relay online" : "Relay offline"}
            </span>
          </div>
          <p className="mt-2 truncate text-sm font-medium text-white">{state.settings.deviceName}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {state.peers.length} device{state.peers.length === 1 ? "" : "s"} nearby
          </p>
          <p className="mt-1 truncate font-mono text-[10px] text-slate-600">room · {state.room}</p>
        </div>

        <p className="mt-5 text-center text-[11px] leading-relaxed text-slate-600">
          Designed &amp; built by
          <br />
          <span className="font-medium text-slate-400">Sharat S Unnithan</span>
        </p>
      </aside>

      <div className="lg:pl-[264px]">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 border-b border-white/5 bg-[#12161d]/90 backdrop-blur-2xl lg:hidden">
          <div className="flex items-center justify-between px-4 py-3">
            <button onClick={() => go("dashboard")} className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#141a22] shadow-[5px_5px_12px_rgba(0,0,0,0.55),-3px_-3px_8px_rgba(255,255,255,0.06)]">
                <Logo size={28} />
              </span>
              <span className="text-base font-semibold tracking-tight text-white">WiFiDrop</span>
            </button>
            <span
              className={`wd-pill border ${
                state.connected
                  ? "border-emerald-400/25 bg-emerald-400/10 text-emerald-300"
                  : "border-rose-400/25 bg-rose-400/10 text-rose-300"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  state.connected ? "bg-emerald-400 wd-live" : "bg-rose-400 animate-pulse"
                }`}
              />
              {state.connected ? "Online" : "Offline"}
            </span>
          </div>
          <nav className="flex gap-1.5 overflow-x-auto px-4 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {navLinks.map((link) => {
              const badge = badgeFor(link.key)
              const isActive = active === link.key
              return (
                <button
                  key={link.key}
                  onClick={() => go(link.key)}
                  className={`relative flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition ${
                    isActive
                      ? "border-indigo-400/40 bg-indigo-500/20 text-white"
                      : "border-white/8 bg-white/[0.03] text-slate-400"
                  }`}
                >
                  <link.icon className="h-3.5 w-3.5" />
                  {link.title}
                  {badge > 0 && (
                    <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-semibold text-white">
                      {badge}
                    </span>
                  )}
                </button>
              )
            })}
          </nav>
        </header>

        <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
          {state.error && (
            <div className="mb-5 flex items-center justify-between gap-4 rounded-2xl border border-amber-400/25 bg-amber-400/10 px-4 py-3 text-sm text-amber-200">
              <span>{state.error}</span>
              <button
                onClick={store.clearError}
                className="shrink-0 rounded-lg border border-amber-300/30 px-2 py-1 text-xs transition hover:bg-amber-300/10"
              >
                Dismiss
              </button>
            </div>
          )}

          <main key={active} className="wd-rise">
            <ActiveComponent />
          </main>

          <footer className="mt-12 flex flex-col items-center justify-between gap-2 border-t border-white/8 pt-6 text-xs text-slate-600 sm:flex-row">
            <span>
              WiFiDrop — local file transfer. No cloud, no accounts.
            </span>
            <span>
              By <span className="font-medium text-slate-400">Sharat S Unnithan</span>
            </span>
          </footer>
        </div>
      </div>
    </div>
  )
}
