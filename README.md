<p align="center">
  <img src="docs/assets/banner.svg" alt="WiFiDrop — send anything, straight across. Direct device-to-device file transfer up to 10 GB, no cloud." width="100%" />
</p>

<h1 align="center">WiFiDrop</h1>

<p align="center">
  <strong>Send anything. Straight across.</strong><br/>
  AirDrop-style file sharing for every phone and computer — no accounts, no uploads, no size drama.
</p>

<p align="center">
  <a href="https://wifidrop-opal.vercel.app"><img src="https://img.shields.io/badge/Open_WiFiDrop-Live-22d3ee?style=for-the-badge&logo=googlechrome&logoColor=0b0f14" alt="Open WiFiDrop" /></a>
  <img src="https://img.shields.io/badge/Transfer-Up_to_10_GB-818cf8?style=for-the-badge&logo=databricks&logoColor=white" alt="Up to 10 GB" />
  <img src="https://img.shields.io/badge/Private-Peer--to--Peer-5eead4?style=for-the-badge&logo=shield&logoColor=0b0f14" alt="Peer to peer" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19-61dafb?style=flat-square&logo=react&logoColor=0b0f14" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-strict-3178c6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Vite-8-646cff?style=flat-square&logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-4-06b6d4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/WebRTC-direct-333?style=flat-square&logo=webrtc&logoColor=white" alt="WebRTC" />
</p>

---

## Try it now

### 🌐 **[wifidrop-opal.vercel.app](https://wifidrop-opal.vercel.app)**

Open it on two devices — a phone, a laptop, a tablet, anything with a browser — and send a file in seconds. No install, no sign-up, no app store.

---

## Why we built this

Moving a file between two devices you own should be the easiest thing in the world. In practice it is usually the hardest.

A 4 GB video won't fit in most chat apps. Email caps out at 25 MB. Cloud drives ask you to upload the whole file, wait, pay for storage, and trust someone else's server with it. AirDrop is wonderful — if both devices happen to be Apple, unlocked, nearby, and in the mood. Windows and Android each have their own half-solution. The moment you mix an iPhone with a Windows laptop, you're back to emailing yourself a link.

WiFiDrop was built around one stubborn idea:

> **Two devices on the same Wi-Fi should be able to send a file to each other directly — immediately, privately, and without a size limit that matters.**

So the file never gets uploaded anywhere. The two browsers open a direct, encrypted connection and stream the bytes straight across your network. A tiny pairing service helps them find each other, then gets out of the way. What's left is something that feels less like "uploading" and more like handing something to the person next to you.

It also looks good doing it. Most utilities treat design as an afterthought; WiFiDrop treats the interface as part of the product — a calm, dark, tactile surface with soft depth, clear progress, and no clutter.

---

## What it does

| | Feature | What it means for you |
|---|---|---|
| ⚡ | **Direct, encrypted transfers** | Files travel straight between devices over a peer-to-peer link. No cloud round-trip, no upload wait. |
| 📦 | **Up to 10 GB per transfer** | Chromium browsers stream straight to disk, so a huge file never has to fit in memory. |
| 🔐 | **SHA-256 verification** | Both sides fingerprint the file as it moves and compare the result — you see *verified*, not "probably fine". |
| 🔢 | **6-digit pairing** | Show a short code on one device, type it on the other. Done. |
| 📷 | **In-site QR scanning** | Scan the pairing code with your camera without leaving the page — works on mobile Safari. |
| 🏠 | **Private rooms** | Only devices in the same room see each other. Share an invite link, never the bare public URL. |
| 📝 | **Text & clipboard sharing** | Beam links, codes, addresses and snippets instantly to one device or many. |
| ⏸️ | **Pause, resume, cancel** | Full control mid-transfer, with live speed, progress and ETA. |
| 🗂️ | **Transfer history** | Review what was sent, received, verified or cancelled. |
| 👤 | **No accounts, ever** | No login, no email, no tracking profile. Open the page and go. |
| 🎨 | **Premium dark UI** | A hand-built neumorphic interface that is genuinely pleasant to use. |

---

## How it works

<p align="center">
  <img src="docs/assets/how-it-works.svg" alt="Animated diagram: pair two devices with a short code, open a direct encrypted link, and verify the transfer with SHA-256." width="100%" />
</p>

<p align="center">
  <sub>🎬 <a href="docs/assets/how-it-works.mp4"><strong>Watch the 4-second MP4 version</strong></a> · 1200×480</sub>
</p>

1. **Pair.** Both devices open WiFiDrop. Show a 6-digit code or QR on one, confirm it on the other.
2. **Connect.** The browsers negotiate a direct, encrypted peer-to-peer data channel.
3. **Stream.** The file is sent in 256 KB chunks with backpressure — straight from disk to disk.
4. **Verify.** Each side hashes the file and compares SHA-256 fingerprints. Green check, or a clear mismatch.

The pairing service only helps devices discover each other. File bytes and shared text never pass through it.

---

## Screenshots

<p align="center">
  <img src="docs/screenshots/dashboard.png" alt="WiFiDrop dashboard with quick actions and live transfer stats" width="49%" />
  <img src="docs/screenshots/devices.png" alt="Nearby devices with private rooms, pairing codes and QR scanning" width="49%" />
</p>
<p align="center">
  <sub><strong>Overview</strong> — everything at a glance, with live device and transfer stats.</sub>
  <br/>
  <sub><strong>Nearby devices</strong> — private rooms, invite links, 6-digit pairing and in-site QR.</sub>
</p>

<p align="center">
  <img src="docs/screenshots/send.png" alt="Send files screen with drag-and-drop and a 10 GB limit" width="49%" />
  <img src="docs/screenshots/active.png" alt="Live transfers screen" width="49%" />
</p>
<p align="center">
  <sub><strong>Send files</strong> — drag, drop or browse. Any file type, up to 10 GB.</sub>
  <br/>
  <sub><strong>Live transfers</strong> — chunked streaming with checksum verification.</sub>
</p>

<p align="center">
  <img src="docs/screenshots/incoming.png" alt="Incoming transfer requests waiting for approval" width="49%" />
  <img src="docs/screenshots/history.png" alt="Transfer history with checksum status" width="49%" />
</p>
<p align="center">
  <sub><strong>Incoming</strong> — nothing is written to disk until you accept.</sub>
  <br/>
  <sub><strong>History</strong> — a local record of every verified and cancelled transfer.</sub>
</p>

<p align="center">
  <img src="docs/screenshots/text.png" alt="Share text and clipboard screen" width="49%" />
  <img src="docs/screenshots/settings.png" alt="Settings for device name, privacy and checksum verification" width="49%" />
</p>
<p align="center">
  <sub><strong>Text &amp; clipboard</strong> — beam links and snippets as easily as files.</sub>
  <br/>
  <sub><strong>Settings</strong> — peer-to-peer only, auto-accept, always-on checksums.</sub>
</p>

<p align="center">
  <img src="docs/screenshots/about.png" alt="About WiFiDrop and credits" width="74%" />
</p>

---

## Privacy & security

WiFiDrop is designed so that **the files are never the product.**

- **No file storage.** Bytes stream directly between devices and are never written to a server.
- **Encrypted in transit.** WebRTC data channels use DTLS encryption by default.
- **End-to-end integrity.** SHA-256 is computed incrementally on both sides and compared; the UI shows a verified result.
- **Private by default.** Devices only see peers in the same room. You pair deliberately with a short code or QR.
- **No accounts.** Nothing to sign up for, nothing to log in to, no profile to leak.
- **Receiver approval.** Incoming transfers wait for your explicit accept unless you opt into auto-accept.
- **Local history.** Transfer records live in your browser, not on a server.

> The web is a public place, but your files never are. Treat the pairing code like a temporary key: share it with the device you trust, not with the world.

---

## Built with

| Layer | Technology |
|---|---|
| Interface | React 19 · TypeScript · Vite 8 |
| Styling | Tailwind CSS 4 · custom neumorphic design system |
| Transfer | WebRTC data channels · 256 KB chunked streaming with backpressure |
| Integrity | Incremental SHA-256 on both sender and receiver |
| Files | File System Access API for true disk-to-disk streaming |
| Pairing | 6-digit codes · in-site QR scanning (jsQR) · QR generation |
| Pairing service | WebSockets · room isolation · presence (serverless + local implementations included) |
| Local service | Python · FastAPI · WebSockets |
| Icons | Lucide |

### Browser support

| Platform | Experience |
|---|---|
| **Chrome / Edge / Brave (desktop)** | Full support, including 10 GB disk streaming. |
| **Android Chrome** | Full support, disk streaming, best mobile experience for huge files. |
| **iOS / Safari** | Works well for normal files. Very large transfers fall back to memory because the Save Picker API is unavailable. |
| **Firefox** | Works for everyday files; large transfers fall back to memory. |

---

## Self-host it

WiFiDrop ships as two pieces: the React client and a small pairing service. File bytes always travel directly between devices — the service only handles presence, rooms and pairing, so it never needs to store files.

### Option A — local network (fastest)

Requires Python 3.10+ and Node 20+.

```bash
git clone https://github.com/SHARAT-S-UNNITHAN/wifidrop.git
cd wifidrop
python -m pip install -r backend/requirements.txt
cd backend
uvicorn main:app --host 0.0.0.0 --port 8000
```

In a second terminal:

```bash
cd wifidrop/frontend
npm install
npm run dev
```

Open the URL Vite prints (`http://<your-LAN-IP>:5173`) on both devices. Leave `VITE_BACKEND_URL` empty for local mode.

### Option B — hosted pairing service

The `cloudflare/` folder contains an optional serverless WebSocket service for pairing across networks.

```bash
cd cloudflare
npm install
npx wrangler deploy
```

Build the frontend against **your own** deployment:

```bash
cd frontend
VITE_BACKEND_URL=https://your-pairing-service.example npm run build
```

On PowerShell:

```powershell
cd frontend
$env:VITE_BACKEND_URL="https://your-pairing-service.example"
npm run build
```

Finally, set `ALLOWED_ORIGINS` in `cloudflare/wrangler.toml` to your frontend origin. No credentials ship with this repo — configure your own secrets with `npx wrangler secret put <NAME>` (the required names are listed in `cloudflare/src/index.ts`).

> The public demo is just one deployment. Self-host it on your own hardware or account and nothing changes for your users.

---

## The design

WiFiDrop's visual language is built around **soft, physical depth on a dark surface** — raised cards, inset wells, restrained glows, and one confident accent gradient. Every state has a clear visual answer: connected, waiting, streaming, verified, cancelled. Motion is used to explain, not to decorate: progress moves, checks pop in, panels rise gently into place.

The result is a utility that feels calm under pressure — even when it's moving a 10 GB file.

---

## Credits

<p align="center">
  <strong>Designed &amp; built by Sharat S Unnithan</strong><br/>
  <sub>Transfer engine, pairing flow, and interface — from scratch.</sub>
</p>

<p align="center">
  <sub>WiFiDrop · v1.0 · Made for the joy of sending something to someone, instantly.</sub>
</p>
---

## License

Released under the [MIT License](LICENSE). Copyright (c) 2026 Sharat S Unnithan.
