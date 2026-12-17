import type { GameModule } from '../../shared/types';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from './constants';
import { GhughutiAscentEngine } from './engine';

export const ghughutiAscentModule: GameModule = {
  id: 'ghughuti-ascent',
  title: "Ghughuti's Ascent",
  garhwaliSubtitle: 'Temple step climber',
  description:
    'Bounce up stone chaukhat steps, wooden pathal planks, and prayer-flag springs toward snowy Himalayan shrines while dodging or stomping mountain eagles.',
  badge: 'Playable',
  status: 'playable',
  unlockKafals: 250,
  accentColor: '#9E2A2B',
  controlsHint: 'Drag, mouse, or A/D and arrows to steer',
  logicalWidth: LOGICAL_WIDTH,
  logicalHeight: LOGICAL_HEIGHT,
  mount(canvas, callbacks, initialBestScore) {
    return new GhughutiAscentEngine(canvas, callbacks, initialBestScore);
  },
};
