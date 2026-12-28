<p align="center">
  <img src="./assets/banner.png" alt="Ronin 2048 — Shadow of the Neon Moon" width="100%" />
</p>

<h1 align="center">⚔️ RONIN // 2048</h1>

<p align="center">
  <strong>Merge the blades. Master the neon moon. Become the Phantom.</strong><br/>
  A neon samurai reimagining of 2048 with a live katana duel, procedural shamisen/taiko music, tactical power-ups, daily challenges, and full mobile support.
</p>

<p align="center">
  <a href="https://dayjit.github.io/ronin-2048/"><img src="https://img.shields.io/badge/PLAY_LIVE-GitHub_Pages-ff2e55?style=for-the-badge&logo=github" alt="Play Live" /></a>
  <img src="https://img.shields.io/badge/HTML5-Vanilla_JS-22d3ee?style=for-the-badge&logo=javascript&logoColor=05050d" alt="HTML5 Vanilla JS" />
  <img src="https://img.shields.io/badge/Canvas_2D-Web_Audio_API-ffd166?style=for-the-badge" alt="Canvas 2D and Web Audio API" />
  <img src="https://img.shields.io/badge/PWA-Mobile_Ready-34d399?style=for-the-badge" alt="PWA Mobile Ready" />
  <img src="https://img.shields.io/badge/License-MIT-a78bfa?style=for-the-badge" alt="MIT License" />
</p>

---

## 🎮 Live Preview

> **Play instantly in your browser (desktop or mobile):** **[https://dayjit.github.io/ronin-2048/](https://dayjit.github.io/ronin-2048/)**

| Start Screen & Live Samurai Duel | Desktop Gameplay | Mobile Portrait (`390×844`) |
| :---: | :---: | :---: |
| <img src="./assets/screenshot-start.png" alt="Ronin 2048 Start Screen" width="320" /> | <img src="./assets/screenshot-desktop.png" alt="Ronin 2048 Desktop Gameplay" width="320" /> | <img src="./assets/screenshot-mobile.png" alt="Ronin 2048 Mobile View" width="160" /> |

---

## ✨ Features

- **⚔️ Live Background Samurai Duel (`duel.js`)** — Two articulated neon fighters (*Ronin* vs *Crimson Blade*) clash behind the board with flowing scarves, dash afterimages, sweeping katana slash arcs, hitstop freeze-frames, shockwaves, and sparks that react to your biggest merges.
- **🎵 Procedural Soundtrack & Combat Audio (`audio.js`)** — Synthesized 100% in real time using the **Web Audio API** (zero external MP3s, works offline):
  - **Blade Rave** *(128 BPM)* — Driving kick, taiko toms, bass, fast Japanese *In-Sen* shamisen arpeggios & shakuhachi lead
  - **Midnight Duel** *(96 BPM)* — Brooding rolling taiko war drums, drone bass & dramatic koto
  - **Silent Wind** — Ambient breeze & sparse pentatonic chimes
  - Independent **Music** & **SFX** volume controls + metallic katana parry clash audio + automatic pause on tab switch / ad break
- **⚡ Tactical Power-Ups & Rewarded-Ad Hooks (`platform.js`)**
  - **Katana Slice** — Slash and destroy any single blocking tile
  - **Ascend** — Double any chosen tile `≤ 512` to its next rank
  - **Second Wind** — On defeat, slice away the 3 lowest tiles to revive once per run
- **📅 Daily Duel & Streak Tracking** — Deterministic UTC daily seeded board with `DAILY BEST` and streak counter
- **🎨 3 Neon Stances & 2 Modes** — Switch between **Crimson Moon**, **Guiding Wind**, and **Sakura Dusk**; play **Classic (`90/10`)** or faster **Ronin Blitz (`75/25`)**
- **🏆 Records, Ranking & Score Card Share** — Top 10 local leaderboard, 12 unlockable samurai ranks, 12-move undo stack, `localStorage` auto-save, and one-tap **720×900 PNG Score Card** export
- **📱 Portal & Play Store Ready** — Includes `platform.js` (auto-detects **CrazyGames SDK v3**, **Poki SDK v2**, **Capacitor/AdMob**, or Standalone Web), `manifest.webmanifest`, offline `sw.js`, `capacitor.config.json`, `privacy.html`, and app icons

---

## 🏯 Samurai Rank Ladder

| Tile | Kanji | Rank | Tile | Kanji | Rank |
| :---: | :---: | :--- | :---: | :---: | :--- |
| `2` | 浪 | **RONIN** | `128` | 雷 | **STORM** |
| `4` | 竹 | **BAMBOO** | `256` | 焔 | **EMBER** |
| `8` | 狐 | **FOX** | `512` | 刀 | **KATANA** |
| `16` | 楓 | **MAPLE** | `1024` | 将 | **SHOGUN** |
| `32` | 風 | **WIND** | `2048` | 鬼 | **PHANTOM** |
| `64` | 桜 | **SAKURA** | `4096+` | 神 / 永 | **KAMI / ETERNAL** |

---

## 🕹️ Controls

| Key / Gesture | Action |
| :--- | :--- |
| `↑` `↓` `←` `→` / `WASD` / **Swipe** | Slide & merge tiles |
| `Z` / `Backspace` | Undo last move *(up to 12 moves)* |
| `B` | Toggle background music |
| `M` | Toggle SFX |
| `R` | Start a new game |
| `Esc` | Cancel targeting / Close modal / Return to Menu |

---

## 🚀 Run Locally

No build step or dependencies required:

```bash
git clone https://github.com/DAYJIT/ronin-2048.git
cd ronin-2048
# Option 1: Double-click index.html in any modern browser
# Option 2: Serve locally
python -m http.server 8765 --bind 127.0.0.1
```

Then visit **http://127.0.0.1:8765**.

---

## 🗂️ Project Structure

```text
ronin-2048/
├── index.html              # Game shell, Start Screen, board & modals
├── styles.css              # Neon stances, glassmorphism, animations & responsive UI
├── game.js                 # Core 2048 engine, Daily Duel, power-ups, records & ranking
├── duel.js                 # Articulated Canvas 2D live background samurai duel
├── audio.js                # Procedural Web Audio soundtrack sequencer & combat SFX
├── particles.js            # Sakura petals, embers, Guiding Wind & merge/slice FX
├── platform.js             # CrazyGames v3 / Poki v2 / Capacitor AdMob SDK bridge
├── manifest.webmanifest    # PWA manifest
├── sw.js                   # Offline-first service worker
├── capacitor.config.json   # Android / Google Play Capacitor config
├── privacy.html            # Privacy policy page
├── UPLOAD_GUIDE.md         # Poki, CrazyGames & Play Store submission checklist
├── icons/                  # Favicon, 192×192 & 512×512 app icons
└── assets/                 # Banner, covers & gameplay screenshots
```

---

## 📦 Portal & Store Deployment

See **[UPLOAD_GUIDE.md](./UPLOAD_GUIDE.md)** for step-by-step publishing instructions for:
- **CrazyGames** *(uncomment the SDK v3 `<script>` tag in `index.html`)*
- **Poki** *(uncomment the SDK v2 `<script>` tag in `index.html`)*
- **Google Play Store** *(wrap with Capacitor Android)*

---

## 📄 License

Released under the **[MIT License](./LICENSE)** © 2026 [DAYJIT](https://github.com/DAYJIT).
