import type { GameModule } from '../../shared/types';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from './constants';
import { AuliDownhillEngine } from './engine';

export const auliDownhillModule: GameModule = {
  id: 'auli-downhill',
  title: 'Auli Downhill',
  garhwaliSubtitle: 'Bugyal ski slalom',
  description:
    'Carve down snowy Auli meadows between deodar pines, thread wooden slalom gates, sip hot Pahadi chai, and outrun the snow leopard.',
  badge: 'Playable',
  status: 'playable',
  unlockKafals: 100,
  accentColor: '#9E2A2B',
  controlsHint: 'Drag, mouse, or A/D and arrows to carve',
  logicalWidth: LOGICAL_WIDTH,
  logicalHeight: LOGICAL_HEIGHT,
  mount(canvas, callbacks, initialBestScore) {
    return new AuliDownhillEngine(canvas, callbacks, initialBestScore);
  },
};
