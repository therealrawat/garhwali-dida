import {
  drawGridSprite,
  getGridSpriteAspect,
  getSeamlessBackdrop,
  runnerAssets,
} from './runnerAssets';

export type SceneryCategory = 'landmark' | 'foliage' | 'village';

interface PropDef {
  row: number;
  col: number;
  category: SceneryCategory;
  height: number;
  overlap: number;
  speedMin: number;
  speedMax: number;
}

const SCENERY_PROPS: readonly PropDef[] = [
  // Landmarks
  { row: 0, col: 0, category: 'landmark', height: 58, overlap: 3, speedMin: 0.45, speedMax: 0.54 },
  { row: 0, col: 1, category: 'landmark', height: 48, overlap: 3, speedMin: 0.48, speedMax: 0.58 },
  { row: 0, col: 2, category: 'landmark', height: 52, overlap: 3, speedMin: 0.46, speedMax: 0.56 },
  // Foliage & structures
  { row: 1, col: 0, category: 'foliage', height: 64, overlap: 3, speedMin: 0.50, speedMax: 0.64 },
  { row: 1, col: 1, category: 'foliage', height: 54, overlap: 3, speedMin: 0.50, speedMax: 0.64 },
  { row: 1, col: 2, category: 'foliage', height: 24, overlap: 3, speedMin: 0.58, speedMax: 0.70 },
  { row: 1, col: 3, category: 'foliage', height: 26, overlap: 3, speedMin: 0.56, speedMax: 0.68 },
  // Village life
  { row: 2, col: 0, category: 'village', height: 34, overlap: 2, speedMin: 0.54, speedMax: 0.66 },
  { row: 2, col: 1, category: 'village', height: 34, overlap: 2, speedMin: 0.54, speedMax: 0.66 },
  { row: 2, col: 2, category: 'village', height: 22, overlap: 3, speedMin: 0.60, speedMax: 0.70 },
];

export interface ActiveSceneryProp {
  x: number;
  row: number;
  col: number;
  height: number;
  overlap: number;
  speedFactor: number;
  flipX: boolean;
}

export interface ActiveCloud {
  x: number;
  yRatio: number;
  height: number;
  speedFactor: number;
}

export class ParallaxSceneryPool {
  public props: ActiveSceneryProp[] = [];
  public clouds: ActiveCloud[] = [];
  private propTimer = 0.8;
  private cloudTimer = 1.6;
  private lastCategory: SceneryCategory = 'village';

  constructor(logicalWidth = 384) {
    this.seed(logicalWidth);
  }

  public reset(logicalWidth = 384): void {
    this.props = [];
    this.clouds = [];
    this.propTimer = 0.9 + Math.random() * 0.9;
    this.cloudTimer = 1.2 + Math.random() * 1.4;
    this.seed(logicalWidth);
  }

  private seed(logicalWidth: number): void {
    // Seed initial clouds & 3 midground props so the trail feels alive from frame 1
    this.clouds.push(
      { x: 56, yRatio: 0.16, height: 22, speedFactor: 0.17 },
      { x: Math.round(logicalWidth * 0.62), yRatio: 0.25, height: 18, speedFactor: 0.22 },
    );

    const starterX = [36, 178, 318];
    const starterCategories: SceneryCategory[] = ['foliage', 'landmark', 'village'];
    for (let i = 0; i < starterX.length; i++) {
      this.spawnPropAt(starterX[i], starterCategories[i]);
    }
  }

  public update(dt: number, worldSpeed: number, logicalWidth = 384): void {
    // Scroll & recycle clouds
    for (const c of this.clouds) {
      c.x -= worldSpeed * c.speedFactor * dt;
    }
    this.clouds = this.clouds.filter((c) => c.x > -90);

    this.cloudTimer -= dt;
    if (this.cloudTimer <= 0 && this.clouds.length < 4) {
      this.clouds.push({
        x: logicalWidth + 50,
        yRatio: 0.11 + Math.random() * 0.2,
        height: 16 + Math.round(Math.random() * 10),
        speedFactor: 0.15 + Math.random() * 0.1,
      });
      this.cloudTimer = 2.6 + Math.random() * 2.8;
    }

    // Scroll & recycle midground props
    for (const p of this.props) {
      p.x -= worldSpeed * p.speedFactor * dt;
    }
    this.props = this.props.filter((p) => p.x > -140);

    this.propTimer -= dt;
    if (this.propTimer <= 0) {
      const nextCat = this.pickNextCategory();
      this.spawnPropAt(logicalWidth + 60, nextCat);
      // Spawn every 1.2s–2.8s with varied spacing
      this.propTimer = 1.2 + Math.random() * 1.6;
    }
  }

  private pickNextCategory(): SceneryCategory {
    const order: SceneryCategory[] = ['landmark', 'foliage', 'village'];
    const candidates = order.filter((c) => c !== this.lastCategory);
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    this.lastCategory = chosen;
    return chosen;
  }

  private spawnPropAt(x: number, category: SceneryCategory): void {
    const pool = SCENERY_PROPS.filter((p) => p.category === category);
    const def = pool[Math.floor(Math.random() * pool.length)] ?? SCENERY_PROPS[0];
    const speedFactor =
      def.speedMin + Math.random() * (def.speedMax - def.speedMin);
    this.props.push({
      x,
      row: def.row,
      col: def.col,
      height: def.height,
      overlap: def.overlap,
      speedFactor,
      flipX: category === 'foliage' && Math.random() < 0.45,
    });
  }
}

export function drawParallaxBackdropLayer(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  loaded: boolean,
  scrollDistancePx: number,
  groundY: number,
  logicalWidth: number,
  skyFallbackColor: string,
  tintOverlay?: string,
): boolean {
  if (!loaded || !img) return false;
  const seamless = getSeamlessBackdrop(img);
  if (!seamless) return false;

  ctx.imageSmoothingEnabled = false;

  // Preserve 16:9 proportion so peaks are never squished; anchor trail edge right at groundY
  const drawH = Math.max(220, Math.round(logicalWidth * (9 / 16) * 1.06));
  const drawY = Math.round(groundY - drawH * 0.81);
  const singleTileW = Math.round(drawH * (img.naturalWidth / img.naturalHeight));
  const doubleTileW = singleTileW * 2;

  if (drawY > 0) {
    ctx.fillStyle = skyFallbackColor;
    ctx.fillRect(0, 0, logicalWidth, drawY + 2);
  }

  const offset = Math.floor(scrollDistancePx * 0.1) % doubleTileW;
  for (let x = -offset; x < logicalWidth; x += doubleTileW) {
    ctx.drawImage(
      seamless,
      0,
      0,
      seamless.width,
      seamless.height,
      x,
      drawY,
      doubleTileW,
      drawH,
    );
  }

  if (tintOverlay) {
    ctx.fillStyle = tintOverlay;
    ctx.fillRect(0, 0, logicalWidth, groundY);
  }

  return true;
}

export function drawParallaxCloudsLayer(
  ctx: CanvasRenderingContext2D,
  clouds: readonly ActiveCloud[],
  groundY: number,
): boolean {
  const img = runnerAssets.spritesScenery;
  if (!runnerAssets.sceneryLoaded || !img) return false;

  const aspect = getGridSpriteAspect(img, 3, 4, 2, 3);
  for (const c of clouds) {
    const dw = Math.max(16, Math.round(c.height * aspect));
    const dy = Math.round(groundY * c.yRatio);
    drawGridSprite(ctx, img, 3, 4, 2, 3, c.x, dy, dw, c.height, false);
  }
  return true;
}

export function drawParallaxPropsLayer(
  ctx: CanvasRenderingContext2D,
  props: readonly ActiveSceneryProp[],
  groundY: number,
): boolean {
  const img = runnerAssets.spritesScenery;
  if (!runnerAssets.sceneryLoaded || !img) return false;

  for (const p of props) {
    const aspect = getGridSpriteAspect(img, 3, 4, p.row, p.col);
    const dw = Math.max(12, Math.round(p.height * aspect));
    const dy = Math.round(groundY - p.height + p.overlap);
    drawGridSprite(
      ctx,
      img,
      3,
      4,
      p.row,
      p.col,
      p.x,
      dy,
      dw,
      p.height,
      p.flipX,
    );
  }
  return true;
}
