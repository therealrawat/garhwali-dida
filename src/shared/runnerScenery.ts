import type { DidaAnimState } from './dida/sprite';
import type { RunnerCharacter } from './types';
import {
  drawGridSprite,
  getGridSpriteAspect,
  getSeamlessBackdrop,
  runnerAssets,
} from './runnerAssets';

export type SceneryCategory = 'landmark' | 'foliage' | 'village';
export type ScenerySheet = 'scenery' | 'houses' | 'temples';

interface PropDef {
  sheet: ScenerySheet;
  row: number;
  col: number;
  category: SceneryCategory;
  height: number;
  overlap: number;
  speedMin: number;
  speedMax: number;
  weight: number;
}

const SCENERY_PROPS: readonly PropDef[] = [
  // Primary Village Buildings & Houses (sprites-houses.png, 3x2 grid) — tucked ~12% behind ground edge
  { sheet: 'houses', row: 0, col: 0, category: 'landmark', height: 68, overlap: 8, speedMin: 0.43, speedMax: 0.47, weight: 4.0 },
  { sheet: 'houses', row: 0, col: 1, category: 'landmark', height: 58, overlap: 7, speedMin: 0.43, speedMax: 0.47, weight: 4.0 },
  { sheet: 'houses', row: 1, col: 0, category: 'landmark', height: 56, overlap: 7, speedMin: 0.43, speedMax: 0.47, weight: 3.5 },
  { sheet: 'houses', row: 1, col: 1, category: 'landmark', height: 60, overlap: 7, speedMin: 0.43, speedMax: 0.47, weight: 2.8 },
  { sheet: 'houses', row: 2, col: 0, category: 'landmark', height: 56, overlap: 7, speedMin: 0.43, speedMax: 0.47, weight: 3.2 },
  { sheet: 'houses', row: 2, col: 1, category: 'landmark', height: 58, overlap: 7, speedMin: 0.43, speedMax: 0.47, weight: 3.2 },
  // Rare Landmarks (Himalayan temples from sprites-temples.png, 3x2 grid) — tucked ~12% behind ground edge
  { sheet: 'temples', row: 0, col: 0, category: 'landmark', height: 74, overlap: 9, speedMin: 0.43, speedMax: 0.47, weight: 0.5 },
  { sheet: 'temples', row: 0, col: 1, category: 'landmark', height: 68, overlap: 8, speedMin: 0.43, speedMax: 0.47, weight: 0.5 },
  { sheet: 'temples', row: 1, col: 0, category: 'landmark', height: 68, overlap: 8, speedMin: 0.43, speedMax: 0.47, weight: 0.5 },
  { sheet: 'temples', row: 1, col: 1, category: 'landmark', height: 72, overlap: 9, speedMin: 0.43, speedMax: 0.47, weight: 0.5 },
  { sheet: 'temples', row: 2, col: 0, category: 'landmark', height: 54, overlap: 7, speedMin: 0.43, speedMax: 0.47, weight: 0.5 },
  { sheet: 'temples', row: 2, col: 1, category: 'landmark', height: 72, overlap: 9, speedMin: 0.43, speedMax: 0.47, weight: 0.5 },
  // Foliage & structures (sprites-scenery.png Row 1)
  { sheet: 'scenery', row: 1, col: 0, category: 'foliage', height: 64, overlap: 3, speedMin: 0.50, speedMax: 0.64, weight: 1 },
  { sheet: 'scenery', row: 1, col: 1, category: 'foliage', height: 54, overlap: 3, speedMin: 0.50, speedMax: 0.64, weight: 1 },
  { sheet: 'scenery', row: 1, col: 2, category: 'foliage', height: 24, overlap: 3, speedMin: 0.58, speedMax: 0.70, weight: 1 },
  { sheet: 'scenery', row: 1, col: 3, category: 'foliage', height: 26, overlap: 3, speedMin: 0.56, speedMax: 0.68, weight: 1 },
  // Village life (sprites-scenery.png Row 2)
  { sheet: 'scenery', row: 2, col: 0, category: 'village', height: 34, overlap: 2, speedMin: 0.54, speedMax: 0.66, weight: 1 },
  { sheet: 'scenery', row: 2, col: 1, category: 'village', height: 34, overlap: 2, speedMin: 0.54, speedMax: 0.66, weight: 1 },
  { sheet: 'scenery', row: 2, col: 2, category: 'village', height: 22, overlap: 3, speedMin: 0.60, speedMax: 0.70, weight: 1 },
];

export interface ActiveSceneryProp {
  sheet: ScenerySheet;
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
  private propsSinceTemple = 2;

  constructor(logicalWidth = 384) {
    this.seed(logicalWidth);
  }

  public reset(logicalWidth = 384): void {
    this.props = [];
    this.clouds = [];
    this.propTimer = 0.9 + Math.random() * 0.9;
    this.cloudTimer = 1.2 + Math.random() * 1.4;
    this.propsSinceTemple = 2;
    this.seed(logicalWidth);
  }

  private seed(logicalWidth: number): void {
    this.clouds.push(
      { x: 56, yRatio: 0.16, height: 22, speedFactor: 0.17 },
      { x: Math.round(logicalWidth * 0.62), yRatio: 0.25, height: 18, speedFactor: 0.22 },
    );

    const starterX = [36, 178, 318];
    const starterCategories: SceneryCategory[] = ['foliage', 'landmark', 'village'];
    for (let i = 0; i < starterX.length; i++) {
      this.spawnPropAt(starterX[i], starterCategories[i], false);
    }
  }

  public update(dt: number, worldSpeed: number, logicalWidth = 384): void {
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

    for (const p of this.props) {
      p.x -= worldSpeed * p.speedFactor * dt;
    }
    this.props = this.props.filter((p) => p.x > -180);

    this.propTimer -= dt;
    if (this.propTimer <= 0) {
      const nextCat = this.pickNextCategory();
      this.spawnPropAt(logicalWidth + 60, nextCat, this.propsSinceTemple >= 3);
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

  private spawnPropAt(
    x: number,
    category: SceneryCategory,
    allowTemples = true,
  ): void {
    const pool = SCENERY_PROPS.filter(
      (p) =>
        p.category === category && (allowTemples || p.sheet !== 'temples'),
    );
    const totalWeight = pool.reduce((sum, item) => sum + item.weight, 0);
    let roll = Math.random() * totalWeight;
    let def = pool[0] ?? SCENERY_PROPS[0];
    for (const item of pool) {
      roll -= item.weight;
      if (roll <= 0) {
        def = item;
        break;
      }
    }

    if (def.sheet === 'temples') {
      this.propsSinceTemple = 0;
    } else {
      this.propsSinceTemple++;
    }

    const speedFactor =
      def.speedMin + Math.random() * (def.speedMax - def.speedMin);
    this.props.push({
      sheet: def.sheet,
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

  const drawH = Math.max(220, Math.round(logicalWidth * (9 / 16) * 1.06));
  const drawY = Math.round(groundY - drawH * 0.81);
  const tileW = Math.round(drawH * (seamless.width / seamless.height));

  if (drawY > 0) {
    ctx.fillStyle = skyFallbackColor;
    ctx.fillRect(0, 0, logicalWidth, drawY + 2);
  }

  const offset = Math.floor(scrollDistancePx * 0.1) % tileW;
  for (let x = -offset; x < logicalWidth; x += tileW) {
    ctx.drawImage(
      seamless,
      0,
      0,
      seamless.width,
      seamless.height,
      x,
      drawY,
      tileW,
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
  const sheetConfig: Record<
    ScenerySheet,
    { img: HTMLImageElement | null; rows: number; cols: number; minW: number }
  > = {
    scenery: { img: runnerAssets.spritesScenery, rows: 3, cols: 4, minW: 12 },
    houses: { img: runnerAssets.spritesHouses, rows: 3, cols: 2, minW: 20 },
    temples: { img: runnerAssets.spritesTemples, rows: 3, cols: 2, minW: 20 },
  };

  if (
    !sheetConfig.scenery.img &&
    !sheetConfig.houses.img &&
    !sheetConfig.temples.img
  ) {
    return false;
  }

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  for (const p of props) {
    const cfg = sheetConfig[p.sheet];
    if (!cfg.img) continue;
    const aspect = getGridSpriteAspect(cfg.img, cfg.rows, cfg.cols, p.row, p.col);
    const dw = Math.max(cfg.minW, Math.round(p.height * aspect));
    const dy = Math.round(groundY - p.height + p.overlap);

    if (p.sheet === 'houses' || p.sheet === 'temples') {
      // Subtle foundation shadow anchored along the ground edge beneath each building
      ctx.globalAlpha = 1;
      drawContactShadow(ctx, p.x + dw / 2, groundY - 1, dw * 0.45, 4, 0.20);
    }

    ctx.globalAlpha = 0.82;
    drawGridSprite(
      ctx,
      cfg.img,
      cfg.rows,
      cfg.cols,
      p.row,
      p.col,
      p.x,
      dy,
      dw,
      p.height,
      p.sheet === 'scenery' ? p.flipX : false,
    );
  }
  ctx.restore();
  return true;
}

export function drawContactShadow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  groundY: number,
  rx: number,
  ry = 3,
  alpha = 0.35,
): void {
  ctx.save();
  ctx.fillStyle = `rgba(16, 18, 20, ${alpha.toFixed(2)})`;
  ctx.beginPath();
  ctx.ellipse(
    Math.round(cx),
    Math.round(groundY + 1),
    Math.max(4, Math.round(rx)),
    ry,
    0,
    0,
    Math.PI * 2,
  );
  ctx.fill();
  ctx.restore();
}

export function drawRunnerCharacter(
  ctx: CanvasRenderingContext2D,
  options: {
    character: RunnerCharacter;
    x: number;
    y: number;
    boxWidth: number;
    boxHeight: number;
    groundY: number;
    state: DidaAnimState;
    timeMs: number;
    flashWhite?: boolean;
  },
): boolean {
  const img = runnerAssets.spritesDidaDadi;
  if (!runnerAssets.didaDadiLoaded || !img) return false;

  const row = options.character === 'dadi' ? 1 : 0;
  let col = 0;
  switch (options.state) {
    case 'idle':
      col = 0;
      break;
    case 'run':
    case 'sprint':
      col = (Math.floor(options.timeMs / 95) % 3) + 1;
      break;
    case 'jump':
      col = 4;
      break;
    case 'fall':
    case 'hurt':
    case 'stumble':
    default:
      col = 5;
      break;
  }

  const feetY = options.y + options.boxHeight;
  const airDist = Math.max(0, options.groundY - feetY);
  const shadowScale = Math.max(0.45, 1 - airDist / 90);
  drawContactShadow(
    ctx,
    options.x + options.boxWidth / 2,
    options.groundY,
    13 * shadowScale,
    3,
    0.35 * shadowScale,
  );

  const aspect = getGridSpriteAspect(img, 2, 7, row, col);
  const drawH = options.boxHeight;
  const drawW = Math.round(drawH * aspect);
  const dx = Math.round(options.x + options.boxWidth / 2 - drawW / 2);
  const dy = Math.round(feetY - drawH);

  if (options.flashWhite) {
    ctx.save();
    ctx.globalAlpha = 0.6;
    drawGridSprite(ctx, img, 2, 7, row, col, dx, dy, drawW, drawH, false);
    ctx.restore();
  } else {
    drawGridSprite(ctx, img, 2, 7, row, col, dx, dy, drawW, drawH, false);
  }

  return true;
}
