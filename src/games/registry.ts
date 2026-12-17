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
    title: 'AULI DOWNHILL',
    garhwaliSubtitle: 'BUGYAL SKI SLALOM',
    description:
      'Carve down Auli’s snow-draped alpine meadows on wooden skis, weaving between deodar pines & Nanda Devi wind gusts.',
    badge: 'GAME 02 • UPCOMING',
    status: 'coming-soon',
    unlockKafals: 100,
    accentColor: '#3A86B8',
    controlsHint: 'Swipe Left/Right or Arrow Keys to Carve',
    logicalWidth: 384,
    logicalHeight: 240,
    mount: () => noopController,
  },
  {
    id: 'ghughuti-ascent',
    title: "GHUGHUTI'S ASCENT",
    garhwaliSubtitle: 'TEMPLE STEP CLIMBER',
    description:
      'Leap up ancient stone chaukhat stairs and brass ghanti bells before the rolling valley mist catches up.',
    badge: 'GAME 03 • UPCOMING',
    status: 'coming-soon',
    unlockKafals: 250,
    accentColor: '#4C8C4A',
    controlsHint: 'Tap Left / Right to Leap Steps',
    logicalWidth: 384,
    logicalHeight: 240,
    mount: () => noopController,
  },
  {
    id: 'aipan-brick-breaker',
    title: 'AIPAN BREAKER',
    garhwaliSubtitle: 'MANDALA ARCADE',
    description:
      'Bounce a glowing brass-lotus orb off Dida’s carved walnut paddle to clear sacred geometric Aipan tile patterns.',
    badge: 'GAME 04 • UPCOMING',
    status: 'coming-soon',
    unlockKafals: 400,
    accentColor: '#D88C28',
    controlsHint: 'Drag or Arrow Keys to Slide Paddle',
    logicalWidth: 384,
    logicalHeight: 240,
    mount: () => noopController,
  },
];

export function getGameById(id: string): GameModule | undefined {
  return GAME_REGISTRY.find((g) => g.id === id);
}
