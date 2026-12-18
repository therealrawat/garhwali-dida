export type CropKind = 'mandua' | 'saag' | 'veg' | 'jhangora';

export interface CropPatch {
  id: number;
  row: number;
  col: number;
  x: number;
  kind: CropKind;
  variant: number;
  hp: number;
  maxHp: number;
  shakeTimer: number;
  regrowFlashTimer: number;
}

export type InvaderKind = 'cow' | 'monkey' | 'boar';
export type InvaderBehavior =
  | 'enter'
  | 'charge-warn'
  | 'munch'
  | 'hop'
  | 'bolt'
  | 'flee';

export interface Invader {
  id: number;
  kind: InvaderKind;
  row: number;
  fromRow: number;
  toRow: number;
  hopProgress: number;
  hopDuration: number;
  hopCooldown: number;
  x: number;
  dir: 1 | -1; // 1 = facing/moving right, -1 = left
  speed: number;
  hp: number;
  maxHp: number;
  behavior: InvaderBehavior;
  targetPatchId: number | null;
  munchTimer: number;
  munchDuration: number;
  warnTimer: number;
  hitFlashTimer: number;
  stunTimer: number;
  carryingLoot: boolean;
  animSeed: number;
}

export interface Projectile {
  id: number;
  kind: 'pebble' | 'chappal';
  x: number;
  y: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  targetInvaderId: number | null;
  progress: number;
  duration: number;
  row: number;
  dir: 1 | -1;
  rotation: number;
  hitIds: number[];
}

export interface ShoutBubble {
  id: number;
  x: number;
  y: number;
  text: string;
  accentColor: string;
  life: number;
  maxLife: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
  kind?: 'square' | 'star';
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

export interface ScheduledSpawn {
  delaySec: number;
  kind: InvaderKind;
  row: number;
  side: 'left' | 'right';
}
