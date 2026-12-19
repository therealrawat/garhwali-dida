import type { GameModule } from '../../shared/types';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from './constants';
import { NetworkEngine } from './engine';

export const networkModule: GameModule = {
  id: 'network',
  title: 'Net-Work',
  garhwaliSubtitle: 'Hunt rooftop signal before the battery dies',
  description:
    'Climb onto the stone kothi terrace at dusk, raise the phone into mountain wind gusts to lock 2–3 bars, fill the download bar to 100%, and dodge swooping crows',
  badge: 'Playable',
  status: 'playable',
  accentColor: '#4A9C6D',
  controlsHint: 'A/D or Arrows to walk, hold Space (or Reach button) to raise phone',
  logicalWidth: LOGICAL_WIDTH,
  logicalHeight: LOGICAL_HEIGHT,
  mount(canvas, callbacks, initialBestScore) {
    return new NetworkEngine(canvas, callbacks, initialBestScore);
  },
};
