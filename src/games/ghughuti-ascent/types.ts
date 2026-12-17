export type BiomeKind = 'foothills' | 'buransh' | 'shrine';

export type PlatformKind = 'stone' | 'moving' | 'crumble' | 'spring';

export interface PlatformEntity {
  id: number;
  kind: PlatformKind;
  x: number;
  y: number;
  width: number;
  height: number;
  vx: number;
  broken: boolean;
  breakTimer: number;
  springTimer: number;
}

export interface EagleEntity {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  vx: number;
  wingPhase: number;
  stomped: boolean;
}

export type AscentCollectibleKind = 'kafal' | 'garland';

export interface CollectibleEntity {
  id: number;
  kind: AscentCollectibleKind;
  x: number;
  y: number;
  size: number;
  collected: boolean;
  bobPhase: number;
}

export interface AscentParticle {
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
