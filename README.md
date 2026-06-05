# 🌸 BLOOM — Secret Digital Memory Collage Gift Experience

> *A cozy, vintage-styled interactive scrapbook and digital collage gift crafted for that one special person who makes everything bloom.*

BLOOM is a romantic, hand-crafted digital gift experience. It enables you to compile private messages, memory polaroids, and a custom soundtrack into an interactive pinboard canvas. The experience is locked behind a 4-digit security PIN and sealed inside an envelope with a custom monogram wax seal that splits and opens upon tap.

---

## 🎨 Visual Previews

| ✍️ 1. Scrapbook Crafting Table (Compose) | ✉️ 2. Monogram Wax Seal Envelope | 🎵 3. Scattered Memory Collage Board |
| :---: | :---: | :---: |
| ![Compose Page](./public/assets/screenshot1.png) | ![Wax Seal Envelope](./public/assets/screenshot2.png) | ![Memory Collage](./public/assets/screenshot3.png) |

---

## ✨ Key Features

- **Cozy Scrapbook Crafting Table**: A delightful 6-step creation wizard designed to look like a physical wood-and-cream workspace. Complete with peeking cat/teddy stickers, warm calligraphic script fonts, floral flower progress indicators (`🌸`), and sketched borders.
- **Monogram Wax Seal Envelope**: An interactive 3D-styled parchment envelope sealed with a poured crimson wax seal stamp displaying the couple's monogram initials (e.g., `R + J`). Tapping the seal triggers a shake, cracks and splits the seal down the middle, and perspective-folds the top envelope flap open using GSAP physics.
- **Interactive Scratch-Off Polaroids**: Photos are displayed as strewn Polaroid cards held down by dynamic, semi-translucent floral washi tapes. Users scratch off the silver coating on each image using their mouse or finger to reveal private memory photos, accompanied by confetti and sparkle animations.
- **Custom Retro Vinyl Player**: A custom-designed vinyl record player that loads the selected Spotify soundtrack. It spins a vinyl disc using the recipient's favorite flower (tulips) as the album art, supporting interactive play, pause, and volume controls.
- **Atmospheric Background & Touch Sparkles**: Dynamic background layer with falling red rose and pink tulip petals drifting down the canvas, combined with a touch/mouse-following golden star and heart sparkle trail that decays gracefully.
- **Local Dev Server database & Upload Sync**: Vite dev middleware hooks that handle saving to a local `mock_db.json` database and uploading images directly to local folders, enabling full-featured local WiFi testing on mobile devices without any database config.

---

## 🛠️ Tech Stack

- **Core**: React + Vite (ES Modules)
- **Styling**: Tailwind CSS + Vanilla CSS `@keyframes` transitions
- **Animation**: GSAP (Wax seal cracks, flap opening, pop entries) + Framer Motion (Page transition orchestration)
- **Interactive Elements**: HTML5 Canvas (Scratch-off canvas overlay, particle touch sparkles trail), `canvas-confetti` (Polaroid reveal)
- **Database/Storage**: Supabase Client (standard integration) + Local Disk Server middleware fallback (for offline/local network dev)
- **Security**: SHA-256 Hashing (`js-sha256` pure JS package) for password hashing over plain HTTP local network connections

---

## 🚀 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v16 or higher recommended)
- `npm` (packaged with Node.js)

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/Gourav-Shetty/bloom.git
   cd bloom
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Run the development server:
   ```bash
   npm run dev
   ```
   Open `http://localhost:5174` in your browser. (The local dev server host is set to `true` so you can access it on your phone/tablet over the same WiFi via your computer's IP address).

### Production Build

To compile and optimize the files for production:
```bash
npm run build
```
The bundled files will be generated inside the `dist/` directory.

---

## 📁 Project Structure

```text
bloom/
├── public/                 # Static assets
│   ├── assets/             # Watercolor stickers, wallpaper, and screenshots
│   ├── manifest.webmanifest# PWA manifest
│   └── sw.js               # Service worker for offline caching
├── src/
│   ├── assets/             # Statically imported component assets
│   ├── components/
│   │   └── ScratchPhoto.jsx# Scratch-off Polaroid card component
│   ├── pages/
│   │   ├── ComposePage.jsx # Cozy scrapbook crafting wizard
│   │   └── GiftPage.jsx    # Recipient unsealing, lock screen, and collage page
│   ├── App.css             # Root and custom animations
│   ├── App.jsx             # React router configuration
│   ├── index.css           # Tailwind directives and customized classes
│   └── supabase.js         # Supabase client wrapper & local disk DB fallback
├── supabase/
│   └── schema.sql          # Postgres SQL table schema
├── package.json
├── tailwind.config.js
└── vite.config.js          # Vite configuration & mock server upload middleware
```

---

## 📄 License

This project is licensed under the MIT License.
