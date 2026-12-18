import type { GameCatalogEntry } from '../shared/types';

export const GAME_REGISTRY: GameCatalogEntry[] = [
  {
    id: 'kafal-runner',
    title: 'Kafal Runner',
    garhwaliSubtitle: 'Pahad trail dash',
    description:
      'Sprint across Garhwali khet terraces, clear boulders, deodar logs, and thorny bushes, and fill your kandi with wild kafals.',
    badge: 'Playable',
    status: 'playable',
    accentColor: '#9E2A2B',
    controlsHint: 'Tap or Space to jump, swipe down or S to drop',
    logicalWidth: 384,
    logicalHeight: 240,
    load: () => import('./kafal-runner').then((m) => m.kafalRunnerModule),
  },
  {
    id: 'bhag-dida',
    title: 'Bhag Dida',
    garhwaliSubtitle: 'Outrun Bagh, Reekh & Masad',
    description:
      'Sprint across khet terraces, snowy ridges, gadhera streams, and thorny hisalu thickets while outrunning Himalayan predators.',
    badge: 'Playable',
    status: 'playable',
    // unlockKafals: 500,
    accentColor: '#9E2A2B',
    controlsHint: 'Tap or Space to jump, swipe down or S to drop',
    logicalWidth: 384,
    logicalHeight: 240,
    load: () => import('./bhag-dida').then((m) => m.bhagDidaModule),
  },

  {
    id: 'khet-bacha',
    title: 'Khet Bacha',
    garhwaliSubtitle: 'Defend the terrace from cows, monkeys & boars',
    description:
      'Stand guard on the dry-stone puista wall with Dida, fling pebbles and Pahadi shouts to shoo stray cows, hopping monkeys, and charging boars, and unleash the flying chappal.',
    badge: 'Playable',
    status: 'playable',
    unlockKafals: 500,
    accentColor: '#4A7C59',
    controlsHint:
      'Tap animals to throw · Tap Chappal at 100% rage · Keys: WASD/Arrows + Space + C',
    logicalWidth: 360,
    logicalHeight: 676,
    load: () => import('./khet-bacha').then((m) => m.khetBachaModule),
  },
  {
    id: 'auli-downhill',
    title: 'Auli Downhill',
    garhwaliSubtitle: 'Bugyal ski slalom',
    description:
      'Carve down snowy Auli meadows between deodar pines, thread wooden slalom gates, sip hot Pahadi chai, and outrun the snow leopard.',
    badge: 'Playable',
    status: 'playable',
    unlockKafals: 100,
    accentColor: '#9E2A2B',
    controlsHint: 'Drag, mouse, or A/D and arrows to carve',
    logicalWidth: 384,
    logicalHeight: 240,
    load: () => import('./auli-downhill').then((m) => m.auliDownhillModule),
  },
  // {
  //   id: 'ghughuti-ascent',
  //   title: "Ghughuti's Ascent",
  //   garhwaliSubtitle: 'Temple step climber',
  //   description:
  //     'Bounce up stone chaukhat steps, wooden pathal planks, and prayer-flag springs toward snowy Himalayan shrines while dodging or stomping mountain eagles.',
  //   badge: 'Playable',
  //   status: 'playable',
  //   unlockKafals: 250,
  //   accentColor: '#9E2A2B',
  //   controlsHint: 'Drag, mouse, or A/D and arrows to steer',
  //   logicalWidth: 384,
  //   logicalHeight: 240,
  //   load: () => import('./ghughuti-ascent').then((m) => m.ghughutiAscentModule),
  // },
  // {
  //   id: 'aipan-breaker',
  //   title: 'Aipan Breaker',
  //   garhwaliSubtitle: 'Mandala arcade',
  //   description:
  //     'Bounce a glowing brass ball off Dida’s carved walnut paddle to shatter sacred geometric Aipan motifs, trigger ghanti shockwaves, and catch falling Kafals.',
  //   badge: 'Playable',
  //   status: 'playable',
  //   unlockKafals: 400,
  //   accentColor: '#9E2A2B',
  //   controlsHint: 'Drag, mouse, or A/D to slide · Tap or Space to launch',
  //   logicalWidth: 384,
  //   logicalHeight: 240,
  //   load: () => import('./aipan-breaker').then((m) => m.aipanBreakerModule),
  // },
];

export function getGameById(id: string): GameCatalogEntry | undefined {
  return GAME_REGISTRY.find((g) => g.id === id);
}
