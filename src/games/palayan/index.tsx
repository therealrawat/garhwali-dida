import type { GameModule } from '../../shared/types';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from './constants';
import { PalayanEngine } from './engine';

export const palayanModule: GameModule = {
  id: 'palayan',
  title: 'Palayan',
  garhwaliSubtitle: 'Keep the hillside homestead alive',
  description:
    'Guard the mandua crop from wild boars, empty leaky brass buckets during monsoon gusts, and keep the doorstep lantern glowing across three seasons as nearby village lights dim',
  badge: 'Playable',
  status: 'playable',
  accentColor: '#9E2A2B',
  controlsHint: 'Tap stations or boars, or use A/D + Space',
  logicalWidth: LOGICAL_WIDTH,
  logicalHeight: LOGICAL_HEIGHT,
  mount(canvas, callbacks, initialBestScore) {
    return new PalayanEngine(canvas, callbacks, initialBestScore);
  },
};
