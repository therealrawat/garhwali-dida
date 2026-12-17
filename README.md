# Garhwali Dida — Pahadi 16-Bit Arcade

A mobile-first, retro 16-bit style web arcade hub steeped in **Garhwal / Uttarakhand** culture, anchored by **Dida** — wearing a traditional maroon Pahadi topi, woolen sadri, and woven kandi basket.

Built with a decoupled game-module architecture so the shared shell, pixel mascot, chiptune audio, and save system power multiple games without rewriting core systems.

## Games

- **Kafal Runner** *(Playable)* — Sprint across Garhwali khet terraces, leap over deodar logs, boulders, thorny kilmora bushes, and swooping crows, hop onto wooden machan platforms, and collect wild crimson & golden Kafal berries.
- **Auli Downhill** *(Upcoming)* — Alpine ski slalom through snowy Bugyal slopes.
- **Ghughuti's Ascent** *(Upcoming)* — Vertical temple-step climber.
- **Aipan Breaker** *(Upcoming)* — Sacred geometric Aipan mandala brick breaker.

## Controls

| Action | Touch / Pointer | Keyboard |
| --- | --- | --- |
| Start / Jump | Tap canvas (hold briefly for higher jump) | `Space` / `W` / `ArrowUp` |
| Fast-Drop | Swipe down while airborne | `S` / `ArrowDown` |
| Pause / Resume | Top bar Pause button | `P` / `Escape` |
| Mute / Unmute | Top bar Speaker button | `M` |
| Instant Restart | End / Pause overlay button | `R` |

## Tech Stack

- **Framework:** React 18, TypeScript, Vite
- **Styling:** Tailwind CSS v4 (mobile-first `100dvh` viewport framing, safe-area insets, retro pixel styling)
- **Rendering:** Native HTML5 `<canvas>` 2D API (`imageSmoothingEnabled = false`)
- **Audio:** Web Audio API synthesized retro SFX (no external audio assets)
- **Persistence:** `localStorage` (`totalKafals`, per-game `highScores`, `unlockedGames`, `muted`, `lastPlayedGameId`)

## Architecture

Game loops (`requestAnimationFrame` + fixed/clamped `dt` physics) run strictly outside React state via a `GameSessionController` interface, while React renders only the Village Hub, HUD, Pause, and Game-Over overlays.

```text
src/
├── shared/
│   ├── dida/
│   │   ├── sprite.ts          # Reusable 16x20 pixel-art Dida renderer (idle, run, jump, fall, hurt)
│   │   └── theme.ts           # Pahadi topi, sadri, kandi & Garhwal world palette
│   ├── ui/
│   │   ├── DidaPortrait.tsx   # Animated canvas mascot preview for Hub & End screens
│   │   ├── EndOverlay.tsx     # Score summary, Kafal stash, instant restart & Hub navigation
│   │   ├── GameShell.tsx      # Full-viewport 100dvh arcade wrapper, HUD, pause & mute
│   │   ├── HubOverlay.tsx     # Village Arcade game switcher
│   │   └── PixelIcons.tsx     # Crisp pixel-art SVG icons
│   ├── audio.ts               # Web Audio API chiptune SFX synthesizer
│   ├── storage.ts             # Unified localStorage save state helpers
│   └── types.ts               # Shared GameModule & SaveState contracts
├── games/
│   ├── kafal-runner/
│   │   ├── constants.ts       # Physics, coyote time, jump buffer, speed curve
│   │   ├── engine.ts          # Clamped-dt loop, collisions, particles & HUD sync
│   │   ├── renderer.ts        # Parallax Himalayas, khet terraces, pathal houses, jhula pul
│   │   ├── spawner.ts         # Pattern-based obstacle, platform & Kafal spawner
│   │   └── index.tsx          # GameModule definition
│   └── registry.ts            # Active & upcoming game modules
├── App.tsx
└── main.tsx
```

## Getting Started

```bash
npm install
npm run dev
```

### Scripts

- `npm run dev` — Start the Vite development server
- `npm run typecheck` — Run TypeScript type checking (`tsc --noEmit`)
- `npm run build` — Type-check and build the static production bundle into `dist/`
- `npm run preview` — Preview the production build locally
