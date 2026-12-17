import type { GameModule } from '../../shared/types';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from './constants';
import { AipanBreakerEngine } from './engine';

export const aipanBreakerModule: GameModule = {
  id: 'aipan-breaker',
  title: 'Aipan Breaker',
  garhwaliSubtitle: 'Mandala arcade',
  description:
    'Bounce a glowing brass ball off Dida’s carved walnut paddle to shatter sacred geometric Aipan motifs, trigger ghanti shockwaves, and catch falling Kafals.',
  badge: 'Playable',
  status: 'playable',
  unlockKafals: 400,
  accentColor: '#9E2A2B',
  controlsHint: 'Drag, mouse, or A/D to slide · Tap or Space to launch',
  logicalWidth: LOGICAL_WIDTH,
  logicalHeight: LOGICAL_HEIGHT,
  mount(canvas, callbacks, initialBestScore) {
    return new AipanBreakerEngine(canvas, callbacks, initialBestScore);
  },
};
