<div align="center">

<br/>

```
╔══════════════════════════════════════════════════════╗
║                                                      ║
║          🌸  B L O O M                               ║
║                                                      ║
║     a secret digital memory collage                  ║
║     for the one who makes everything bloom           ║
║                                                      ║
╚══════════════════════════════════════════════════════╝
```

[![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=white&labelColor=20232A)](https://reactjs.org/)
[![Vite](https://img.shields.io/badge/Vite-5-646CFF?style=flat-square&logo=vite&logoColor=white&labelColor=1a1a2e)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-v3-38BDF8?style=flat-square&logo=tailwindcss&logoColor=white&labelColor=0f172a)](https://tailwindcss.com/)
[![GSAP](https://img.shields.io/badge/GSAP-Animations-88CE02?style=flat-square&logo=greensock&logoColor=white&labelColor=1a1a1a)](https://gsap.com/)
[![Supabase](https://img.shields.io/badge/Supabase-Database-3ECF8E?style=flat-square&logo=supabase&logoColor=white&labelColor=1a1a1a)](https://supabase.com/)
[![PWA](https://img.shields.io/badge/PWA-Ready-5A0FC8?style=flat-square&logo=pwa&logoColor=white&labelColor=1a1a1a)](https://web.dev/progressive-web-apps/)

<br/>

*Compose a PIN-locked digital gift — a rich, scrollable scrapbook of photos, music, and handwritten letters — and send it as a single secret link.*

<br/>

</div>

---

## ✨ What is BLOOM?

BLOOM is a romantic interactive gift experience. You compose a private collage — flowers, a handwritten letter, memory polaroids, and a Spotify soundtrack — and it lives behind a 4-digit PIN at a secret link. She opens it, scratches the photos, reads your letter, and the music plays.

No app install. No account. Just a link.

---

## 🎬 The Experience

She opens the link and moves through six moments:

```
  Loading          Lock Screen       Bouquet Reveal
  ────────         ────────────      ──────────────
  Spinning         Floral            Flowers bloom
  rose wreath      wallpaper +       one by one on
  on cream bg      PIN pad           sage green bg

  Gift Box         Intro End         Memory Collage
  ────────         ─────────         ──────────────
  Illustrated      Flowers bloom     Crimson canvas
  box — tap        up from the       letters, music,
  to open          bottom edge       scratch photos
```

### 📸 Preview

<div align="center">

**Scrapbook Crafting Table (Compose)**
![Compose Page](docs/screenshots/screenshot1.png)

<br/>

**Scattered Memory Collage Board (Gift)**
![Memory Collage](docs/screenshots/screenshot3.png)

</div>

---

## 🌹 Features

### For You (Compose)
- **6-step wizard** — names & PIN, bouquet style, letter, media, photos, collage theme
- **Floral progress bar** — `🌸` indicators that fill as you step through
- **Drag-to-reorder photo uploader** — up to 6 memory photos
- **Spotify embed** — paste any Spotify track link, it embeds as a custom vinyl player
- **Scheduled reveal** — lock the gift until a specific date and time
- **QR code + link** — shareable via any channel when done

### For Her (Gift Page)
- **Animated loading screen** — spinning watercolor rose wreath
- **PIN lock screen** — floral wallpaper, parchment card, elegant numpad
- **Bouquet reveal** — flowers animate in one by one with GSAP, "picked just for you"
- **Gift box intro** — illustrated box opens, flowers bloom from the bottom edge
- **Scratch-to-reveal polaroids** — canvas-based scratch cards, auto-complete at 30%
- **Letter scroll** — black torn-paper card with wax seal, calligraphic script font
- **Vinyl record music player** — spinning disc, song title, artist, play/pause
- **Scattered sticker collage** — cats, teddy bears, jellyfish, birds, disco ball, XOXO
- **Touch sparkle trail** — golden hearts and stars follow her finger
- **Falling petal particles** — ambient rose and tulip petals drift down the canvas
- **Replay button** — floating petal icon restarts the full experience
- **PWA installable** — she can add it to her home screen

---

## 🛠️ Tech Stack

| Layer | Choice |
|---|---|
| Frontend | React 18 + Vite 5 |
| Styling | Tailwind CSS v3 + custom `@keyframes` |
| Animations | GSAP (wax seal, bouquet, entrance) + Framer Motion (transitions) |
| Scratch effect | HTML5 Canvas — `destination-out` composite |
| Touch particles | HTML5 Canvas — sparkle trail |
| Music | Spotify iFrame Embed API |
| Backend | Supabase (Postgres + Storage) + local disk fallback |
| PIN security | `js-sha256` — pure JS, works over HTTP |
| PWA | Vite PWA plugin, `manifest.webmanifest`, `sw.js` |
| QR Code | `qrcode.react` |
| Confetti | `canvas-confetti` |

---

## 🚀 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) v16 or higher
- npm (comes with Node)

### Installation

```bash
# Clone the repo
git clone https://github.com/Gourav-Shetty/bloom.git
cd bloom

# Install dependencies
npm install

# Start the dev server
npm run dev
```

Open `http://localhost:5174` in your browser.

> **Mobile testing on the same WiFi:** The dev server runs with `host: true` — find your PC's local IP with `ipconfig` (Windows) or `ifconfig` (Mac/Linux), then open `http://YOUR_IP:5174` on your phone.

### Production Build

```bash
npm run build
# Output goes to /dist
```

---

## ⚙️ Supabase Setup (for cross-device links)

> Skip this if you're only testing locally on one device. The local disk fallback handles everything on a single device.

1. Create a free project at [supabase.com](https://supabase.com)
2. Open the SQL editor and run `supabase/schema.sql`
3. Create a storage bucket named `bloom-media` (set to private)
4. Create a `.env` file in the project root:

```env
VITE_SUPABASE_URL=https://yourproject.supabase.co
VITE_SUPABASE_ANON_KEY=your_anon_key_here
```

5. Restart the dev server — the app will use real Supabase automatically when these vars are present.

---

## 📁 Project Structure

```
bloom/
├── docs/
│   └── screenshots/          # README preview images
├── public/
│   ├── assets/               # Watercolor stickers and wallpaper
│   ├── manifest.webmanifest  # PWA manifest
│   └── sw.js                 # Service worker (cache-first)
├── src/
│   ├── assets/               # Statically imported component assets
│   ├── components/
│   │   └── ScratchPhoto.jsx  # Scratch-off polaroid card
│   ├── pages/
│   │   ├── ComposePage.jsx   # 6-step gift composition wizard
│   │   └── GiftPage.jsx      # Full recipient experience state machine
│   ├── App.jsx               # React Router config
│   ├── App.css               # Root styles + custom animations
│   ├── index.css             # Tailwind directives + design tokens
│   └── supabase.js           # Supabase client + local disk fallback
├── supabase/
│   └── schema.sql            # Postgres table definitions
├── vite.config.js            # Vite config + local upload middleware
├── tailwind.config.js
└── package.json
```

---

## 🔒 Security Notes

- PINs are hashed with SHA-256 via `js-sha256` before storage — the plain PIN is never saved
- A random salt is generated per gift and stored alongside the hash
- Media files in Supabase Storage are private — served via signed URLs generated at reveal time only
- Gift IDs are random UUIDs — unguessable by enumeration

---

## 🎨 Design System

| Token | Value |
|---|---|
| Background | `#F2EAD9` cream |
| Collage bg | `#6B0F1A` deep crimson |
| Bouquet bg | `#4A5C3F` sage green |
| Primary accent | `#8B2535` dark rose |
| Script font | Monsieur La Doulaise |
| Display font | Playfair Display |
| Body font | Outfit |

---

## 📄 License

MIT — build something beautiful.

---

<div align="center">

*made with love, for love*

🌸

</div>