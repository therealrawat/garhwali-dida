import type { GameCatalogEntry } from '../shared/types';

export const GAME_REGISTRY: GameCatalogEntry[] = [
  {
    id: 'kafal-runner',
    title: 'Kafal Runner',
    garhwaliSubtitle: 'Pahad trail dash',
    description:
      'Sprint across Garhwali khet terraces, clear boulders, deodar logs, and thorny bushes, and fill your kandi with wild kafals',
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
      'Sprint across khet terraces, snowy ridges, gadhera streams, and thorny hisalu thickets while outrunning Himalayan predators',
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
      'Stand guard on the dry-stone puista wall with Dida, fling pebbles and Pahadi shouts to shoo stray cows, hopping monkeys, and charging boars, and unleash the flying chappal',
    badge: 'Playable',
    status: 'playable',
    unlockKafals: 500,
    accentColor: '#4A7C59',
    controlsHint:
      'Tap animals to throw, tap Chappal at 100% rage, or use WASD/Arrows + Space + C',
    logicalWidth: 360,
    logicalHeight: 676,
    load: () => import('./khet-bacha').then((m) => m.khetBachaModule),
  },
  {
    id: 'palayan',
    title: 'Palayan',
    garhwaliSubtitle: 'Keep the hillside homestead alive',
    description:
      'Guard the mandua crop from wild boars, empty leaky brass buckets during monsoon gusts, and keep the doorstep lantern glowing across three seasons as nearby village lights dim',
    badge: 'Playable',
    status: 'playable',
    accentColor: '#9E2A2B',
    controlsHint: 'Tap stations or boars, or use A/D + Space',
    logicalWidth: 384,
    logicalHeight: 240,
    load: () => import('./palayan').then((m) => m.palayanModule),
  },
  {
    id: 'network',
    title: 'Net-Work',
    garhwaliSubtitle: 'Hunt rooftop signal before the battery dies',
    description:
      'Climb onto the stone kothi terrace at dusk, raise the phone into mountain wind gusts to lock 2–3 bars, fill the download bar to 100%, and dodge swooping crows',
    badge: 'Playable',
    status: 'playable',
    accentColor: '#4A9C6D',
    controlsHint: 'A/D or Arrows to walk, hold Space (or Reach button) to raise phone',
    logicalWidth: 384,
    logicalHeight: 240,
    load: () => import('./network').then((m) => m.networkModule),
  },
  {
    id: 'auli-downhill',
    title: 'Auli Downhill',
    garhwaliSubtitle: 'Bugyal ski slalom',
    description:
      'Carve down snowy Auli meadows between deodar pines, thread wooden slalom gates, sip hot Pahadi chai, and outrun the snow leopard',
    badge: 'Playable',
    status: 'playable',
    unlockKafals: 100,
    accentColor: '#9E2A2B',
    controlsHint: 'Drag, mouse, or A/D and arrows to carve',
    logicalWidth: 384,
    logicalHeight: 240,
    load: () => import('./auli-downhill').then((m) => m.auliDownhillModule),
  },
];

export function getGameById(id: string): GameCatalogEntry | undefined {
  return GAME_REGISTRY.find((g) => g.id === id);
}
