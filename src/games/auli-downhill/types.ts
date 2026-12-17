export type TreeKind = 'deodar' | 'sapling';

export interface TreeEntity {
  id: number;
  kind: TreeKind;
  x: number;
  y: number;
  width: number;
  height: number;
  // Trunk/base collision box relative to top-left
  hitboxX: number;
  hitboxY: number;
  hitboxW: number;
  hitboxH: number;
  bumped: boolean;
}

export type HazardKind = 'boulder' | 'stump';

export interface BoulderEntity {
  id: number;
  kind: HazardKind;
  x: number;
  y: number;
  width: number;
  height: number;
  hitboxInsetX: number;
  hitboxInsetY: number;
  bumped: boolean;
}

export interface SlalomGateEntity {
  id: number;
  x: number; // left pole center
  y: number;
  gapWidth: number;
  status: 'pending' | 'passed' | 'missed';
}

export interface RampEntity {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  triggered: boolean;
}

export type CollectibleKind = 'kafal' | 'chai';

export interface CollectibleEntity {
  id: number;
  kind: CollectibleKind;
  x: number;
  y: number;
  size: number;
  collected: boolean;
  bobPhase: number;
}

export interface SkiTrackPoint {
  x: number;
  y: number;
  lean: number; // -1..1
  alpha: number;
}

export interface SnowFlake {
  x: number;
  y: number;
  speedY: number;
  driftX: number;
  size: number;
}

export interface SnowParticle {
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

export interface SnowLeopardState {
  active: boolean;
  x: number;
  y: number; // relative to top of screen (-28 to didaY)
  targetX: number;
  stridePhase: number;
}
