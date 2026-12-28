<p align="center">
  <img src="./assets/banner.png" alt="Ronin 2048 — Shadow of the Neon Moon" width="100%" />
</p>

<h1 align="center">RONIN 2048</h1>

<p align="center">
  A neon samurai spin on 2048 with a live katana duel, procedural taiko &amp; shamisen music, and daily challenges.<br/>
  Built with plain HTML, CSS, Canvas 2D, and the Web Audio API — no frameworks, no build step.
</p>

<p align="center">
  <a href="https://dayjit.github.io/ronin-2048/"><img src="https://img.shields.io/badge/Play_Now-dayjit.github.io-ff2e55?style=for-the-badge" alt="Play Now" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-a78bfa?style=for-the-badge" alt="MIT License" /></a>
</p>

---

## Try It

**Play in your browser:** [dayjit.github.io/ronin-2048](https://dayjit.github.io/ronin-2048/) — works on desktop and mobile.

| Title Screen | Desktop | Mobile |
| :---: | :---: | :---: |
| <img src="./assets/screenshot-start.png" alt="Start Screen" width="320" /> | <img src="./assets/screenshot-desktop.png" alt="Desktop Gameplay" width="320" /> | <img src="./assets/screenshot-mobile.png" alt="Mobile Gameplay" width="160" /> |

---

## What's Inside

I wanted 2048 to feel less like sliding flat colored boxes and more like a quick late-night duel. Here's what ended up in the game:

- **Live background duel** (`duel.js`) — Two neon samurai silhouettes trade dashes, slashes, and spark-throwing parries behind the grid. Big merges trigger extra clashes.
- **Generated music & sound effects** (`audio.js`) — Everything is synthesized live in the browser with the Web Audio API (no MP3s to load). Pick between *Blade Rave* (fast taiko & shamisen synth), *Midnight Duel* (slower war drums), or *Silent Wind* (quiet chimes).
- **Power-ups** — *Slice* clears a single tile you pick, *Ascend* doubles a tile up to `512`, and *Second Wind* cuts your three lowest tiles on game over so you can keep going.
- **Daily Duel** — A date-seeded board everyone shares for the day, plus a streak counter.
- **Themes & modes** — Three palettes (*Crimson Moon*, *Guiding Wind*, *Sakura Dusk*) and two spawn modes (*Classic* 90/10 and faster *Ronin Blitz* 75/25).
- **Progress & sharing** — Local top-10 records, 12 unlockable samurai ranks, 12-move undo, auto-save in `localStorage`, and a PNG score card export.

---

## Tile Ranks

| Value | Kanji | Rank | Value | Kanji | Rank |
| :---: | :---: | :--- | :---: | :---: | :--- |
| `2` | 浪 | Ronin | `128` | 雷 | Storm |
| `4` | 竹 | Bamboo | `256` | 焔 | Ember |
| `8` | 狐 | Fox | `512` | 刀 | Katana |
| `16` | 楓 | Maple | `1024` | 将 | Shogun |
| `32` | 風 | Wind | `2048` | 鬼 | Phantom |
| `64` | 桜 | Sakura | `4096+` | 神 / 永 | Kami / Eternal |

---

## Controls

- **Arrow keys / WASD / Swipe** — Move tiles
- **Z / Backspace** — Undo (up to 12 moves)
- **B** — Toggle music
- **M** — Toggle sound effects
- **R** — New game
- **Esc** — Cancel power-up / close popup / back to menu

---

## Running Locally

There's nothing to install or compile:

```bash
git clone https://github.com/DAYJIT/ronin-2048.git
cd ronin-2048
python -m http.server 8765 --bind 127.0.0.1
```

Or just double-click `index.html` in your browser.

---

## Files

```text
ronin-2048/
├── index.html       # Layout, start screen, board & modals
├── styles.css       # Themes, neon styling, animations & mobile layout
├── game.js          # 2048 rules, daily duel, power-ups & local saves
├── duel.js          # Background samurai duel (Canvas 2D)
├── audio.js         # Procedural music & SFX (Web Audio API)
├── particles.js     # Sakura petals, wind streaks & merge slashes
├── manifest.webmanifest / sw.js   # Offline PWA support
├── icons/           # App icons & favicon
└── assets/          # Banner, covers & screenshots
```

---

## License

[MIT](./LICENSE) © 2026 [DAYJIT](https://github.com/DAYJIT)
