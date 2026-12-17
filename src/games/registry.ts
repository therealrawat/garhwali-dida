import type { GameModule } from '../shared/types';
import { kafalRunnerModule } from './kafal-runner';

const noopController = {
  start: () => {},
  pause: () => {},
  resume: () => {},
  restart: () => {},
  destroy: () => {},
};

export const GAME_REGISTRY: GameModule[] = [
  kafalRunnerModule,
  {
    id: 'auli-downhill',
    title: 'Auli Downhill',
    garhwaliSubtitle: 'Bugyal ski slalom',
    description: 'Carve snowy Auli meadows between deodar pines and slalom gates.',
    badge: 'Upcoming',
    status: 'coming-soon',
    unlockKafals: 100,
    accentColor: '#9E2A2B',
    controlsHint: 'Swipe left or right to carve',
    logicalWidth: 384,
    logicalHeight: 240,
    mount: () => noopController,
  },
  {
    id: 'ghughuti-ascent',
    title: "Ghughuti's Ascent",
    garhwaliSubtitle: 'Temple step climber',
    description: 'Climb terraced stone chaukhat stairs ahead of the rising valley mist.',
    badge: 'Upcoming',
    status: 'coming-soon',
    unlockKafals: 250,
    accentColor: '#9E2A2B',
    controlsHint: 'Tap left or right to leap steps',
    logicalWidth: 384,
    logicalHeight: 240,
    mount: () => noopController,
  },
  {
    id: 'aipan-brick-breaker',
    title: 'Aipan Breaker',
    garhwaliSubtitle: 'Mandala arcade',
    description: 'Clear geometric rice-paste Aipan patterns with a carved walnut paddle.',
    badge: 'Upcoming',
    status: 'coming-soon',
    unlockKafals: 400,
    accentColor: '#9E2A2B',
    controlsHint: 'Drag or use arrow keys to slide paddle',
    logicalWidth: 384,
    logicalHeight: 240,
    mount: () => noopController,
  },
];

export function getGameById(id: string): GameModule | undefined {
  return GAME_REGISTRY.find((g) => g.id === id);
}
