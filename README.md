# Garhwali-Dida Arcade

> *हिंडा रे! भाग दीदा! घर संभाळा!*

Live at **[garhwali-dida.pages.dev](https://garhwali-dida.pages.dev)**

---

## Why I Built This

**No white-labeling.** This isn't a generic template game with Pahadi sprites pasted on top. Every game in this arcade comes straight out of everyday life in Garhwal and Uttarakhand—the humor, the grit, and the quiet struggles people from the hills actually live through.

**Satire as a mirror.** I use 16-bit nostalgia and dark comedy to hold up a mirror to real hill realities: chasing daylight and predators on steep mountain trails (*Kafal Runner*, *Bhag Dida*), white-knuckling landslides and overloaded shared taxis (*Doli / Sadak*), shooing stray cattle and wild boars out of terraced fields (*Khet Bacha*), and sitting with the bittersweet quiet of empty stone houses left behind by migration (*Palayan*).

**Language & belonging.** Garhwali belongs on screen—not as a footnote or a gimmick. From Devanagari cues across the loading screens (*"रीछ दगड़ नि आई जावो..."*, *"लालटेन बालणु..."*) to everyday expressions inside the games, it's built so people from the hills immediately recognize their own world and voice.

---

## Games Lineup

- **Kafal Runner** — Collecting crimson *kafals* along Garhwal trails.
- **Bhag Dida** — Outrunning dusk and the bear on the mountain path.
- **Auli Downhill** — High-speed snow runs down Auli's slopes.
- **Khet Bacha** — Defending terraced *khets* from stray cows, monkeys, and charging boars with pebbles and a flying *chappal*.
- **Palayan** — A bittersweet 3-season survival loop holding together an empty stone house, *mandua* patch, and lone lantern.
- **Doli / Sadak** *(in progress)* — Balancing an overloaded Bolero/Maxx through potholes, landslides, and a poorly parked Alto.

---

## Tech Stack & Architecture

- **Frontend:** React 18, Vite, TypeScript, Tailwind CSS v4, and native HTML5 `<canvas>` 2D (`imageSmoothingEnabled = false`) for crisp 16-bit pixel art.
- **Audio:** Synthesized Web Audio API foley—rain ambience, brass buckets, footsteps on mud and stone, lamp matches, animal calls, and stone impacts—with zero external audio files.
- **Architecture:** Decoupled game loops (`requestAnimationFrame` + clamped `dt`) outside React state, lazy-loaded per-game manifests, and zero-asset interactive Garhwali loading screens while sprites decode.
- **Assets & Hosting:** Lossless WebP sprite sheets served from **Cloudflare R2** (`garhwali-dida` bucket) with CORS-safe preloading (`crossOrigin = 'anonymous'`); deployed on **Cloudflare Pages**.
- **State:** `localStorage` for high scores, collected *kafals*, unlocked games, character toggle (*Dida* / *Dadi*), and mute preference.

---

## Running Locally

```bash
npm install
cp .env.example .env
# Set VITE_ASSET_BASE_URL to the public R2 URL (default fallback points to the garhwali-dida R2 bucket)
npm run dev
```

### Scripts

- `npm run dev` — Start the Vite dev server
- `npm run typecheck` — Run `tsc --noEmit`
- `npm run build` — Type-check and build production assets into `dist/`
- `npm run preview` — Preview the production build locally

---

Built solo from Uttarakhand, for the hills.
