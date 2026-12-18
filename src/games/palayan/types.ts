import type { ActiveCloud } from '../../shared/runnerScenery';
import type { RunnerCharacter } from '../../shared/types';
import type { PhoneCallCard } from './constants';

export type StationIndex = 0 | 1 | 2;
export type PalayanPhase = 'idle' | 'playing' | 'interlude' | 'paused' | 'gameover';

export interface BoarEntity {
  id: number;
  x: number;
  y: number;
  dir: 1 | -1;
  speed: number;
  hp: number;
  maxHp: number;
  state: 'approaching' | 'eating' | 'fleeing';
  hitFlash: number;
}

export interface PebbleEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetBoarId: number;
}

export interface RainDrop {
  x: number;
  y: number;
  speed: number;
  len: number;
}

export interface CourtyardParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface FloatingCallout {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface PalayanRenderState {
  timeMs: number;
  logicalHeight: number;
  groundY: number;
  phase: PalayanPhase;
  character: RunnerCharacter;
  season: 1 | 2 | 3;
  seasonGarhwali: string;
  seasonEnglish: string;
  seasonProgress: number;
  duskFactor: number;
  litNeighborWindows: number;
  didaX: number;
  didaFacing: 1 | -1;
  didaMoving: boolean;
  throwTimer: number;
  activeStation: StationIndex;
  cropHealth: number;
  rainActive: boolean;
  bucketPlaced: boolean;
  bucketFill: number;
  lanternLight: number;
  boars: BoarEntity[];
  pebbles: PebbleEntity[];
  rainDrops: RainDrop[];
  sceneryClouds: ActiveCloud[];
  particles: CourtyardParticle[];
  callouts: FloatingCallout[];
  shakeX: number;
  shakeY: number;
  interludeCard: PhoneCallCard | null;
}
