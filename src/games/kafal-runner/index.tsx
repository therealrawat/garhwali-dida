import type { GameModule } from '../../shared/types';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from './constants';
import { KafalRunnerEngine } from './engine';

export const kafalRunnerModule: GameModule = {
  id: 'kafal-runner',
  title: 'KAFAL RUNNER',
  garhwaliSubtitle: 'PAHAD TRAIL DASH',
  description:
    'Sprint across Garhwali khet terraces, leap over deodar logs & thorny kilmora bushes, and fill your kandi with wild Kafals!',
  badge: 'GAME 01 • LIVE',
  status: 'playable',
  accentColor: '#9E2A2B',
  controlsHint: 'Tap / Space to Jump • Hold for Higher Jump • Swipe Down / S to Drop',
  logicalWidth: LOGICAL_WIDTH,
  logicalHeight: LOGICAL_HEIGHT,
  mount(canvas, callbacks, initialBestScore) {
    return new KafalRunnerEngine(canvas, callbacks, initialBestScore);
  },
};
