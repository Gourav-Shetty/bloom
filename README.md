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

[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=white&labelColor=20232A)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white&labelColor=1a1a2e)](https://vite.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?style=flat-square&logo=typescript&logoColor=white&labelColor=1a1a2e)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-v4-38BDF8?style=flat-square&logo=tailwindcss&logoColor=white&labelColor=0f172a)](https://tailwindcss.com/)
[![GSAP](https://img.shields.io/badge/GSAP-Animations-88CE02?style=flat-square&logo=greensock&logoColor=white&labelColor=1a1a1a)](https://gsap.com/)
[![Supabase](https://img.shields.io/badge/Supabase-Database-3ECF8E?style=flat-square&logo=supabase&logoColor=white&labelColor=1a1a1a)](https://supabase.com/)
[![PWA](https://img.shields.io/badge/PWA-vite--plugin--pwa-5A0FC8?style=flat-square&logo=pwa&logoColor=white&labelColor=1a1a1a)](https://vite-pwa-org.netlify.app/)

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
| Frontend | React 19 + Vite 8 |
| Language | TypeScript (strict) |
| Styling | Tailwind CSS 4 (`@theme` tokens in `src/index.css`) |
| Animations | GSAP (wax seal, bouquet, entrance) + Motion (transitions) |
| Scratch effect | HTML5 Canvas — `destination-out` composite |
| Touch particles | HTML5 Canvas — sparkle trail |
| Music | Spotify iFrame Embed API |
| Backend | Supabase (Postgres + Storage) via RPCs; dev-only mock backend |
| PIN security | Server-side `verify_gift_pin` RPC — `sha256(pin + salt)` check, attempt log, lockout |
| PWA | `vite-plugin-pwa` (Workbox service worker + generated manifest) |
| QR Code | `qrcode.react` |
| Confetti | `canvas-confetti` |
| Hosting | Vercel |
| Tests | Vitest + Testing Library + jest-axe |

---

## 🚀 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) v22 or higher (`package.json` enforces `>=22.22.2`)
- npm (comes with Node)

### Installation

```bash
# Clone the repo
git clone https://github.com/Gourav-Shetty/bloom.git
cd bloom

# Install dependencies
npm install

# Copy the environment template and fill it in (or skip for local-only dev)
cp .env.example .env

# Start the dev server
npm run dev
```

No `.env` is fine for local testing: the dev-only mock backend (localStorage + local
uploads) takes over when `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` are absent. A
production build without them shows a configuration error instead.

Open `http://localhost:5174` in your browser.

> **Mobile testing on the same WiFi:** The dev server runs with `host: true` — find your PC's local IP with `ipconfig` (Windows) or `ifconfig` (Mac/Linux), then open `http://YOUR_IP:5174` on your phone.

### Production Build

```bash
npm run build
# Output goes to /dist
```

---

## ⚙️ Supabase Setup (for cross-device links)

> Skip this if you're only testing locally on one device. The dev-only mock backend (localStorage + local uploads) handles everything on a single device.

1. Create a free project at [supabase.com](https://supabase.com)
2. Open the SQL editor and run `supabase/schema.sql` (it creates the private `photos` bucket, the tables, the RLS policies and the RPCs; `supabase/migrations/` holds the same changes as ordered migrations for an existing project)
3. Copy `.env.example` to `.env` and fill in the two frontend values from Project Settings → API:

```env
VITE_SUPABASE_URL=https://yourproject.supabase.co
VITE_SUPABASE_ANON_KEY=your_anon_key_here
```

4. Restart the dev server — the app will use real Supabase automatically when these vars are present.

> **Never** put the `service_role` key in `.env` or anywhere else the frontend can see it.
> Only the anon key belongs in the browser; the service role is used exclusively by the
> Supabase edge functions (`sign-gift-media`, `revoke-gift`), where the platform injects it.
> See `supabase/README.md` for the edge functions and the production cutover checklist.

---

## 📁 Project Structure

```
bloom/
├── docs/
│   ├── screenshots/          # README preview images
│   └── superpowers/          # Design spec + implementation plan
├── public/
│   ├── assets/               # Watercolor stickers and wallpaper
│   └── icons/                # PWA icons (192, 512)
├── scripts/
│   └── optimize-assets.mjs   # sharp asset pipeline (npm run assets)
├── src/
│   ├── assets/               # Statically imported component assets
│   ├── features/
│   │   ├── compose/          # 6-step wizard (steps/, validation, create-gift)
│   │   ├── gift/             # Recipient experience (state machine, stages/, components)
│   │   └── manage/           # Management link (summary + revoke)
│   ├── lib/                  # Supabase client, types, scratch, file checks, dev mock
│   ├── ui/                   # Button, Card primitives
│   ├── test/                 # Vitest setup + smoke test
│   ├── App.tsx               # React Router config
│   ├── index.css             # Tailwind 4 import + @theme design tokens
│   └── main.tsx              # Entry point
├── supabase/
│   ├── functions/            # sign-gift-media, revoke-gift edge functions
│   ├── migrations/           # Ordered additive SQL migrations
│   ├── schema.sql            # Full reference schema for a fresh project
│   └── verify-security.sql   # Post-migration assertions
├── vercel.json               # SPA rewrite for Vercel
├── vite.config.ts            # Vite + PWA config and dev mock middleware
├── vitest.config.ts
└── package.json
```

The PWA manifest and service worker (`sw.js`) are generated at build time by
`vite-plugin-pwa` into `dist/`; nothing is hand-maintained in `public/`.

---

## 🔒 Security Notes

- PINs are verified server-side by the `verify_gift_pin` RPC: Postgres checks `sha256(pin + salt)`, so the salt and hash never leave the database and the plain PIN is never stored
- Legacy gifts keep working — they use the same `sha256(pin + salt)` scheme
- Five failed attempts within 15 minutes lock the gift for 15 minutes
- `gifts` and `photos` have Row Level Security with no anon policies; a narrow `gift_public` view exposes only the pre-PIN columns
- Management links carry a one-time token; only its SHA-256 hash (`manage_token_hash`) is stored, and the `revoke-gift` edge function verifies it before deleting anything
- Media files in Supabase Storage are private — short-lived (10 minute) signed URLs come from the `sign-gift-media` edge function after it re-verifies the PIN
- The `service_role` key never enters the repo or the frontend; only the edge functions use it (injected by Supabase)
- Gift IDs are random UUIDs — unguessable by enumeration

---

## 🎨 Design System

| Token | Value |
|---|---|
| Background | `#FFFDF6` cream light |
| Surface | `#FFFEFA` raised / `#F2ECD9` sunken |
| Collage bg | `#6B0F1A` deep crimson (default canvas) |
| Bouquet bg | `#4B5E43` sage green |
| Primary accent | `#6E1B24` crimson |
| Ink | `#2B211C` / muted `#6B5D55` |
| Script font | Dancing Script |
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