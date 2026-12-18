import type { RunnerCharacter } from '../../shared/types';

export const LOGICAL_WIDTH = 384;
export const LOGICAL_HEIGHT = 240;

export const DIDA_WIDTH = 28;
export const DIDA_HEIGHT = 38;
export const DIDA_WALK_SPEED = 205;

export const STATION_TARGETS = [94, 174, 302] as const;

export const MANDUA_X = 64;
export const EAVES_X = 156;
export const HOUSE_CENTER_X = 238;
export const LANTERN_X = 326;

export const THROW_ANIM_SEC = 0.24;
export const ACTION_COOLDOWN_SEC = 0.22;

export interface SeasonConfig {
  season: 1 | 2 | 3;
  garhwaliName: string;
  englishName: string;
  durationSec: number;
  boarIntervalMin: number;
  boarIntervalMax: number;
  boarSpeed: number;
  boarHp: number;
  rainIntervalMin: number;
  rainIntervalMax: number;
  rainDurationSec: number;
  bucketFillRate: number;
  lanternDrainPerSec: number;
  baseDusk: number;
  maxDusk: number;
  litNeighborWindows: number;
}

export const SEASON_CONFIGS: readonly SeasonConfig[] = [
  {
    season: 1,
    garhwaliName: 'Chait',
    englishName: 'Spring',
    durationSec: 32,
    boarIntervalMin: 5.5,
    boarIntervalMax: 8.2,
    boarSpeed: 28,
    boarHp: 1,
    rainIntervalMin: 7.5,
    rainIntervalMax: 10.5,
    rainDurationSec: 6.0,
    bucketFillRate: 13.5,
    lanternDrainPerSec: 2.3,
    baseDusk: 0.0,
    maxDusk: 0.58,
    litNeighborWindows: 3,
  },
  {
    season: 2,
    garhwaliName: 'Chaumasa',
    englishName: 'Monsoon',
    durationSec: 34,
    boarIntervalMin: 4.5,
    boarIntervalMax: 6.8,
    boarSpeed: 34,
    boarHp: 2,
    rainIntervalMin: 5.0,
    rainIntervalMax: 7.8,
    rainDurationSec: 8.0,
    bucketFillRate: 16.5,
    lanternDrainPerSec: 3.1,
    baseDusk: 0.24,
    maxDusk: 0.82,
    litNeighborWindows: 1,
  },
  {
    season: 3,
    garhwaliName: 'Hiund',
    englishName: 'Winter Dusk',
    durationSec: 36,
    boarIntervalMin: 3.8,
    boarIntervalMax: 5.6,
    boarSpeed: 39,
    boarHp: 2,
    rainIntervalMin: 6.2,
    rainIntervalMax: 9.0,
    rainDurationSec: 7.0,
    bucketFillRate: 15.5,
    lanternDrainPerSec: 3.9,
    baseDusk: 0.52,
    maxDusk: 0.96,
    litNeighborWindows: 0,
  },
];

export interface PhoneCallCard {
  caller: string;
  lineOne: string;
  lineTwo: string;
  nextHint: string;
}

export const INTERLUDE_CALLS: Record<1 | 2, PhoneCallCard> = {
  1: {
    caller: 'Beta (Delhi)',
    lineOne: 'Is baar Holi pe pakka aayenge, Maa...',
    lineTwo: 'Bas office se chhutti mil jaaye.',
    nextHint: 'Tap or Space · Chaumasa (Season 2)',
  },
  2: {
    caller: 'Bahu (Dehradun)',
    lineOne: 'Hello? Awaaz kat rahi hai...',
    lineTwo: 'Network kat gaya...',
    nextHint: 'Tap or Space · Hiund (Season 3)',
  },
};

export function getInterludeCall(
  season: 1 | 2,
  character: RunnerCharacter,
): PhoneCallCard {
  if (season === 1) {
    const parentLabel = character === 'dadi' ? 'Maa' : 'Papa';
    return {
      ...INTERLUDE_CALLS[1],
      lineOne: `Is baar Holi pe pakka aayenge, ${parentLabel}...`,
    };
  }
  return INTERLUDE_CALLS[2];
}
