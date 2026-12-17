import type { GameModule } from '../../shared/types';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from './constants';
import { BhagDidaEngine } from './engine';

export const bhagDidaModule: GameModule = {
  id: 'bhag-dida',
  title: 'Bhag Dida',
  garhwaliSubtitle: 'Outrun Bagh, Reekh & Masad',
  description:
    'Sprint across khet terraces, snowy ridges, gadhera streams, and thorny hisalu thickets while outrunning Himalayan predators.',
  badge: 'Playable',
  status: 'playable',
  unlockKafals: 500,
  accentColor: '#9E2A2B',
  controlsHint: 'Tap or Space to jump, swipe down or S to drop',
  logicalWidth: LOGICAL_WIDTH,
  logicalHeight: LOGICAL_HEIGHT,
  mount(canvas, callbacks, initialBestScore) {
    return new BhagDidaEngine(canvas, callbacks, initialBestScore);
  },
};
