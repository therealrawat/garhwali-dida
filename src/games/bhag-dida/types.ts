export type TerrainType = 'khet' | 'snow' | 'water' | 'bush';

export type PredatorType = 'bagh' | 'reekh' | 'masad';

export type InteractiveObstacleKind =
  | 'twig'
  | 'spring-bough'
  | 'rolling-stone'
  | 'stepping-stone'
  | 'thick-bush';

export interface InteractiveObstacle {
  id: number;
  kind: InteractiveObstacleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  hitboxInsetX: number;
  hitboxInsetY: number;
  triggered: boolean;
  smashedByPredator: boolean;
  rotationPhase: number;
}

export interface CollectibleItem {
  id: number;
  kind: 'kafal' | 'chai';
  x: number;
  y: number;
  size: number;
  collected: boolean;
  bobPhase: number;
}

export interface PixelParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  gravity: number;
}

export interface SlashTrail {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}
