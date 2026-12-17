import type { GameModule } from '../shared/types';
import { auliDownhillModule } from './auli-downhill';
import { ghughutiAscentModule } from './ghughuti-ascent';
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
  auliDownhillModule,
  ghughutiAscentModule,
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
