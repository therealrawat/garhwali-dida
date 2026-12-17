import type { GameModule } from '../../shared/types';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from './constants';
import { KafalRunnerEngine } from './engine';

export const kafalRunnerModule: GameModule = {
  id: 'kafal-runner',
  title: 'Kafal Runner',
  garhwaliSubtitle: 'Pahad trail dash',
  description:
    'Sprint across Garhwali khet terraces, clear boulders, deodar logs, and thorny bushes, and fill your kandi with wild kafals.',
  badge: 'Playable',
  status: 'playable',
  accentColor: '#9E2A2B',
  controlsHint: 'Tap or Space to jump, swipe down or S to drop',
  logicalWidth: LOGICAL_WIDTH,
  logicalHeight: LOGICAL_HEIGHT,
  mount(canvas, callbacks, initialBestScore) {
    return new KafalRunnerEngine(canvas, callbacks, initialBestScore);
  },
};
