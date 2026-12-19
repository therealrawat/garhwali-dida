import type { ActiveCloud } from '../../shared/runnerScenery';
import type { RunnerCharacter } from '../../shared/types';

export type NetworkPhase = 'idle' | 'playing' | 'paused' | 'win' | 'gameover';

export interface CrowHazard {
  id: number;
  dir: 1 | -1; // 1 = swooping left->right, -1 = swooping right->left
  x: number;
  y: number;
  startY: number;
  targetX: number;
  targetY: number;
  speed: number;
  phase: 'warning' | 'swooping' | 'leaving';
  warnTimer: number;
  hitChecked: boolean;
  dodgedAwarded: boolean;
}

export interface SignalRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
}

export interface SpeechBubble {
  text: string;
  x: number;
  y: number;
  timer: number;
  maxTimer: number;
  accent: 'green' | 'amber' | 'red' | 'cream';
}

export interface NetworkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
}

export interface WindStreak {
  x: number;
  y: number;
  len: number;
  speedMul: number;
  alpha: number;
}

export interface SmokePuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
}

export interface NetworkRenderState {
  timeMs: number;
  logicalHeight: number;
  roofY: number;
  courtyardY: number;
  phase: NetworkPhase;
  character: RunnerCharacter;
  didaX: number;
  didaFacing: 1 | -1;
  didaMoving: boolean;
  armRaised: boolean;
  fumbleTimer: number;
  signalBars: 0 | 1 | 2 | 3;
  signalBubbleX: number;
  signalBubbleY: number;
  signalHintGlow: number; // 0..1 faint warm/cold glow only when near & raised
  downloadPct: number;
  batteryPct: number;
  score: number;
  stage: number;
  windStrength: number; // -1 (left) .. +1 (right)
  cloudShadowAlpha: number;
  crows: readonly CrowHazard[];
  signalRings: readonly SignalRing[];
  speechBubble: SpeechBubble | null;
  particles: readonly NetworkParticle[];
  windStreaks: readonly WindStreak[];
  smokePuffs: readonly SmokePuff[];
  sceneryClouds: readonly ActiveCloud[];
  shakeX: number;
  shakeY: number;
}
