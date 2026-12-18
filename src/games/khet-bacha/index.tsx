import type { GameModule } from '../../shared/types';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from './constants';
import { KhetBachaEngine } from './engine';

export const khetBachaModule: GameModule = {
  id: 'khet-bacha',
  title: 'Khet Bacha',
  garhwaliSubtitle: 'Defend the terrace from cows, monkeys & boars',
  description:
    'Stand guard on the dry-stone puista wall with Dida, fling pebbles and Pahadi shouts to shoo stray cows, hopping monkeys, and charging boars, and unleash the flying chappal.',
  badge: 'Playable',
  status: 'playable',
  unlockKafals: 500,
  accentColor: '#4A7C59',
  controlsHint:
    'Tap animals to throw · Tap Chappal at 100% rage · Keys: WASD/Arrows + Space + C',
  logicalWidth: LOGICAL_WIDTH,
  logicalHeight: LOGICAL_HEIGHT,
  mount(canvas, callbacks, initialBestScore) {
    return new KhetBachaEngine(canvas, callbacks, initialBestScore);
  },
};
