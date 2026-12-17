export type BrickKind = 'gerua' | 'biswar' | 'ghanti' | 'pathal';

export interface BrickEntity {
  id: number;
  kind: BrickKind;
  x: number;
  y: number;
  width: number;
  height: number;
  hp: number;
  maxHp: number;
  hitFlashTimer: number;
}

export interface BallEntity {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  docked: boolean;
}

export interface PaddleState {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type PowerUpKind = 'kafal' | 'kafal-burst' | 'multiball' | 'wide' | 'fireball';

export interface PowerUpEntity {
  id: number;
  kind: PowerUpKind;
  x: number;
  y: number;
  size: number;
  vy: number;
  bobPhase: number;
}

export interface ShockwaveRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
}

export interface BreakerParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}
