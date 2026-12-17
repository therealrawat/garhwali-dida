# Garhwali Dida — Agent Build Instructions

## 1. Overview
Build **Garhwali Dida**, a mobile-first, retro 16-bit style web arcade / multi-level game hub steeped in **Garhwal / Uttarakhand** culture, anchored by one signature mascot: **Dida**.

The architecture must decouple the **shared shell & mascot** from **individual game modules**, so we ship **Game 1: Kafal Runner** first and can easily add future games or levels (*Auli Downhill*, *Ghughuti's Ascent*, *Aipan Brick Breaker*) without rewriting core systems.

## 2. Tech Stack
- **Framework:** React 18+ with Vite & TypeScript
- **Styling:** Tailwind CSS (for HUD, arcade hub, overlays, responsive framing)
- **Rendering Engine:** Native HTML5 `<canvas>` 2D API (pixel-crisp rendering via `imageSmoothingEnabled = false`)
- **Audio:** Web Audio API synthesized chiptune SFX (no external audio files required)
- **State / Persistence:** `localStorage` for global Kafal coins, per-game high scores, unlocked games/levels, and mute state
- **Deployment Target:** Static SPA (Netlify / Vercel)

## 3. Architecture & Folder Structure
Keep every game's 60fps loop **strictly outside React state** (`requestAnimationFrame` + engine class/refs). React only renders the Hub, HUD, pause/game-over overlays, and audio controls.

```text
garhwali-dida/
├── src/
│   ├── shared/
│   │   ├── dida/
│   │   │   ├── sprite.ts      # Reusable pixel-art Dida renderer (idle, run, jump, fall, hurt)
│   │   │   └── theme.ts       # Signature palette (Pahadi topi, shawl/basket, accents)
│   │   ├── audio.ts           # Shared Web Audio API retro SFX synth
│   │   ├── storage.ts         # Unified save state (totalKafals, highScores, muted)
│   │   ├── types.ts           # Shared GameModule interface & save schema
│   │   └── ui/
│   │       ├── GameShell.tsx  # Full-viewport wrapper (100dvh), safe-area insets, mute/pause
│   │       ├── HubOverlay.tsx # Village/Arcade switcher (select game/level)
│   │       └── EndOverlay.tsx # Instant restart & back-to-hub actions
│   ├── games/
│   │   ├── kafal-runner/      # Game 1 (build now)
│   │   │   ├── engine.ts      # Fixed/clamped dt loop, physics, collisions
│   │   │   ├── constants.ts   # Gravity, jump force, coyote time, speed curve
│   │   │   ├── spawner.ts     # Pattern-based obstacle/collectible spawner
│   │   │   ├── renderer.ts    # Parallax Himalayas, khet terraces, pathal houses, jhula pul
│   │   │   └── index.tsx      # Exports GameModule plugged into App.tsx
│   │   └── registry.ts        # Registers active & upcoming games/levels
│   ├── App.tsx                # Boots directly into Hub or active game
│   └── main.tsx