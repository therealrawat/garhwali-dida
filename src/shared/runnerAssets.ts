import { getAsset, loadGameAssets } from './assetLoader';

export interface SpriteBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface SheetMetadata {
  boxes: Map<string, SpriteBox>;
  sourceCanvas?: HTMLCanvasElement;
}

const sheetMetaCache = new WeakMap<HTMLImageElement, SheetMetadata>();
const seamlessBackdropCache = new WeakMap<HTMLImageElement, HTMLCanvasElement>();

function stripWhiteBackgroundFromEdges(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  rows: number,
  cols: number,
): void {
  const w = canvas.width;
  const h = canvas.height;
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;
  const visited = new Uint8Array(w * h);

  const isBgWhite = (idx4: number): boolean => {
    const a = data[idx4 + 3];
    if (a < 20) return true;
    const r = data[idx4];
    const g = data[idx4 + 1];
    const b = data[idx4 + 2];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    return r >= 232 && g >= 232 && b >= 232 && max - min <= 22;
  };

  // Seed flood-fill from image borders and grid cell gutters so interior snow stays opaque
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const enqueue = (px: number, py: number) => {
    if (px < 0 || px >= w || py < 0 || py >= h) return;
    const pos = py * w + px;
    if (visited[pos]) return;
    if (!isBgWhite(pos * 4)) return;
    visited[pos] = 1;
    queue[tail++] = pos;
  };

  for (let x = 0; x < w; x++) {
    enqueue(x, 0);
    enqueue(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    enqueue(0, y);
    enqueue(w - 1, y);
  }
  for (let r = 1; r < rows; r++) {
    const gy = Math.round((r * h) / rows);
    for (let x = 0; x < w; x += 2) enqueue(x, gy);
  }
  for (let c = 1; c < cols; c++) {
    const gx = Math.round((c * w) / cols);
    for (let y = 0; y < h; y += 2) enqueue(gx, y);
  }

  while (head < tail) {
    const pos = queue[head++];
    data[pos * 4 + 3] = 0;
    const x = pos % w;
    const y = (pos - x) / w;
    if (x > 0) enqueue(x - 1, y);
    if (x + 1 < w) enqueue(x + 1, y);
    if (y > 0) enqueue(x, y - 1);
    if (y + 1 < h) enqueue(x, y + 1);
  }

  ctx.putImageData(imgData, 0, 0);
}

function scanSheetBoxes(
  img: HTMLImageElement,
  rows: number,
  cols: number,
  stripWhiteBg = false,
): SheetMetadata {
  const boxes = new Map<string, SpriteBox>();
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  if (w <= 0 || h <= 0) return { boxes };

  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const octx = off.getContext('2d');
  if (!octx) return { boxes };

  octx.drawImage(img, 0, 0);
  if (stripWhiteBg) {
    stripWhiteBackgroundFromEdges(off, octx, rows, cols);
  }

  const data = octx.getImageData(0, 0, w, h).data;
  const step = 3;

  // 1. Discover contiguous horizontal sprite bands (ignoring tiny < 110px corner marks)
  const rowActive = new Uint8Array(h);
  for (let y = 0; y < h; y += step) {
    const rowOffset = y * w * 4;
    for (let x = 0; x < w; x += step) {
      if (data[rowOffset + x * 4 + 3] > 10) {
        rowActive[y] = 1;
        break;
      }
    }
  }

  const yBands: Array<[number, number]> = [];
  let inY = false;
  let bandStart = 0;
  for (let y = 0; y < h; y += step) {
    if (rowActive[y] && !inY) {
      inY = true;
      bandStart = y;
    } else if (!rowActive[y] && inY) {
      inY = false;
      if (y - bandStart > 110) {
        yBands.push([Math.max(0, bandStart - step), Math.min(h, y + step)]);
      }
    }
  }
  if (inY && h - bandStart > 110) {
    yBands.push([Math.max(0, bandStart - step), h]);
  }

  // 2. Within each row band, discover contiguous horizontal sprites
  if (yBands.length === rows) {
    for (let r = 0; r < rows; r++) {
      const [y0, y1] = yBands[r];
      const colActive = new Uint8Array(w);
      for (let x = 0; x < w; x += step) {
        for (let y = y0; y < y1; y += step) {
          if (data[(y * w + x) * 4 + 3] > 10) {
            colActive[x] = 1;
            break;
          }
        }
      }

      const xBands: Array<[number, number]> = [];
      let inX = false;
      let colStart = 0;
      for (let x = 0; x < w; x += step) {
        if (colActive[x] && !inX) {
          inX = true;
          colStart = x;
        } else if (!colActive[x] && inX) {
          inX = false;
          if (x - colStart > 60) {
            xBands.push([Math.max(0, colStart - step), Math.min(w, x + step)]);
          }
        }
      }
      if (inX && w - colStart > 60) {
        xBands.push([Math.max(0, colStart - step), w]);
      }

      // If adjacent sprites in a row touch across cell borders, slice by uniform columns inside the row band
      const colRanges: Array<[number, number]> =
        xBands.length === cols
          ? xBands
          : Array.from({ length: cols }, (_, c) => [
              Math.floor((c * w) / cols),
              Math.ceil(((c + 1) * w) / cols),
            ]);

      for (let c = 0; c < colRanges.length; c++) {
        const [x0, x1] = colRanges[c];
        let minY = y1;
        let maxY = y0;
        let minX = x1;
        let maxX = x0;
        for (let yy = y0; yy < y1; yy += 2) {
          const rowOff = yy * w * 4;
          for (let xx = x0; xx < x1; xx += 2) {
            if (data[rowOff + xx * 4 + 3] > 10) {
              if (xx < minX) minX = xx;
              if (xx > maxX) maxX = xx;
              if (yy < minY) minY = yy;
              if (yy > maxY) maxY = yy;
            }
          }
        }
        if (maxX > minX && maxY > minY) {
          boxes.set(`${r},${c}`, {
            x: Math.max(0, minX - 1),
            y: Math.max(0, minY - 1),
            w: Math.min(w - minX + 1, maxX - minX + 3),
            h: Math.min(h - minY + 1, maxY - minY + 3),
          });
        }
      }
    }
    return { boxes, sourceCanvas: stripWhiteBg ? off : undefined };
  }

  // Fallback: uniform cell slicing with transparent-padding trim
  const cellW = w / cols;
  const cellH = h / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x0 = Math.floor(c * cellW);
      const y0 = Math.floor(r * cellH);
      const x1 = Math.floor((c + 1) * cellW);
      const y1 = Math.floor((r + 1) * cellH);
      let minY = y1;
      let maxY = y0;
      let minX = x1;
      let maxX = x0;
      for (let yy = y0; yy < y1; yy += 2) {
        const rowOff = yy * w * 4;
        for (let xx = x0; xx < x1; xx += 2) {
          if (data[rowOff + xx * 4 + 3] > 10) {
            if (xx < minX) minX = xx;
            if (xx > maxX) maxX = xx;
            if (yy < minY) minY = yy;
            if (yy > maxY) maxY = yy;
          }
        }
      }
      if (maxX > minX && maxY > minY) {
        boxes.set(`${r},${c}`, {
          x: minX,
          y: minY,
          w: maxX - minX + 2,
          h: maxY - minY + 2,
        });
      }
    }
  }

  return { boxes, sourceCanvas: stripWhiteBg ? off : undefined };
}

function getSheetMetadata(
  img: HTMLImageElement,
  rows: number,
  cols: number,
  stripWhiteBg?: boolean,
): SheetMetadata {
  const cached = sheetMetaCache.get(img);
  if (cached) return cached;
  const autoStrip =
    stripWhiteBg ??
    (img.src.includes('sprites-terrain-biomes') ||
      img.src.includes('sprites-temples'));
  const meta = scanSheetBoxes(img, rows, cols, autoStrip);
  sheetMetaCache.set(img, meta);
  return meta;
}

/**
 * Draws a sprite cell from a grid-based sprite sheet with crisp nearest-neighbor scaling.
 * Computes cell dimensions dynamically from naturalWidth/cols and naturalHeight/rows,
 * trimming outer transparent padding so sprites align flush with the ground line.
 */
export function drawGridSprite(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  rows: number,
  cols: number,
  row: number,
  col: number,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  flipX = false,
): void {
  if (!img.complete || img.naturalWidth <= 0 || img.naturalHeight <= 0) return;

  const meta = getSheetMetadata(img, rows, cols);
  const tight = meta.boxes.get(`${row},${col}`);
  const cellW = img.naturalWidth / cols;
  const cellH = img.naturalHeight / rows;

  const sx = tight ? tight.x : col * cellW;
  const sy = tight ? tight.y : row * cellH;
  const sw = tight ? tight.w : cellW;
  const sh = tight ? tight.h : cellH;

  const source: CanvasImageSource = meta.sourceCanvas ?? img;
  const rx = Math.round(dx);
  const ry = Math.round(dy);
  const rw = Math.round(dw);
  const rh = Math.round(dh);

  ctx.imageSmoothingEnabled = false;
  if (!flipX) {
    ctx.drawImage(source, sx, sy, sw, sh, rx, ry, rw, rh);
    return;
  }

  ctx.save();
  ctx.translate(rx + rw, ry);
  ctx.scale(-1, 1);
  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, rw, rh);
  ctx.restore();
}

export function getGridSpriteAspect(
  img: HTMLImageElement,
  rows: number,
  cols: number,
  row: number,
  col: number,
): number {
  if (!img.complete || img.naturalWidth <= 0) return 1;
  const meta = getSheetMetadata(img, rows, cols);
  const tight = meta.boxes.get(`${row},${col}`);
  if (tight && tight.h > 0) return tight.w / tight.h;
  return (img.naturalWidth / cols) / (img.naturalHeight / rows);
}

/**
 * Builds a horizontally seamless backdrop tile using a soft horizontal crossfade
 * overlap (avoiding horizontal mirroring which creates symmetrical double pines).
 */
export function getSeamlessBackdrop(img: HTMLImageElement): HTMLCanvasElement | null {
  if (!img.complete || img.naturalWidth <= 0 || img.naturalHeight <= 0) return null;
  const cached = seamlessBackdropCache.get(img);
  if (cached) return cached;

  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const blendW = Math.min(240, Math.floor(w * 0.1));
  const outW = w - blendW;

  const c = document.createElement('canvas');
  c.width = outW;
  c.height = h;
  const cctx = c.getContext('2d');
  if (!cctx) return null;

  cctx.imageSmoothingEnabled = false;

  // Prepare source copy with bottom-right corner mark patched
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = w;
  srcCanvas.height = h;
  const sctx = srcCanvas.getContext('2d');
  if (!sctx) return null;
  sctx.drawImage(img, 0, 0);
  if (w >= 2600 && h >= 1480) {
    sctx.drawImage(img, 2100, 1340, 220, 172, 2468, 1340, 220, 172);
  }

  // Draw main body [blendW..w] shifted to [0..outW]
  cctx.drawImage(srcCanvas, blendW, 0, outW, h, 0, 0, outW, h);

  // Softly crossfade left slice [0..blendW] onto the right end [outW-blendW..outW]
  // so wrapping back to x=0 is completely seamless with zero vertical cut or mirroring
  const steps = 24;
  const sliceW = blendW / steps;
  for (let i = 0; i < steps; i++) {
    const alpha = (i + 1) / steps;
    const sx = i * sliceW;
    const dx = outW - blendW + sx;
    cctx.save();
    cctx.globalAlpha = alpha;
    cctx.drawImage(srcCanvas, sx, 0, sliceW + 1, h, dx, 0, sliceW + 1, h);
    cctx.restore();
  }

  seamlessBackdropCache.set(img, c);
  return c;
}

const SRC_BG_DAY = '/assets/shared/bg-day-trail.png';
const SRC_BG_DUSK = '/assets/shared/bg-dusk-trail.png';
const SRC_SCENERY = '/assets/shared/sprites-scenery.png';
const SRC_HOUSES = '/assets/shared/sprites-houses.png';
const SRC_TEMPLES = '/assets/shared/sprites-temples.png';
const SRC_OBSTACLES = '/assets/shared/sprites-obstacles.png';
const SRC_PREDATORS = '/assets/shared/sprites-predators.png';
const SRC_DIDA_DADI = '/assets/shared/sprites-dida-dadi.png';
const SRC_TRAIL_PLATFORMS = '/assets/shared/sprites-trail-platforms.png';
const SRC_TERRAIN_BIOMES = '/assets/shared/sprites-terrain-biomes.png';

class RunnerAssetsStore {
  public get bgDayTrail(): HTMLImageElement | null {
    return getAsset(SRC_BG_DAY) ?? null;
  }
  public get bgDuskTrail(): HTMLImageElement | null {
    return getAsset(SRC_BG_DUSK) ?? null;
  }
  public get spritesScenery(): HTMLImageElement | null {
    return getAsset(SRC_SCENERY) ?? null;
  }
  public get spritesHouses(): HTMLImageElement | null {
    return getAsset(SRC_HOUSES) ?? null;
  }
  public get spritesTemples(): HTMLImageElement | null {
    return getAsset(SRC_TEMPLES) ?? null;
  }
  public get spritesObstacles(): HTMLImageElement | null {
    return getAsset(SRC_OBSTACLES) ?? null;
  }
  public get spritesPredators(): HTMLImageElement | null {
    return getAsset(SRC_PREDATORS) ?? null;
  }
  public get spritesDidaDadi(): HTMLImageElement | null {
    return getAsset(SRC_DIDA_DADI) ?? null;
  }
  public get spritesTrailPlatforms(): HTMLImageElement | null {
    return getAsset(SRC_TRAIL_PLATFORMS) ?? null;
  }
  public get spritesTerrainBiomes(): HTMLImageElement | null {
    return getAsset(SRC_TERRAIN_BIOMES) ?? null;
  }

  public get bgDayLoaded(): boolean {
    return Boolean(this.bgDayTrail);
  }
  public get bgDuskLoaded(): boolean {
    return Boolean(this.bgDuskTrail);
  }
  public get sceneryLoaded(): boolean {
    return Boolean(this.spritesScenery);
  }
  public get housesLoaded(): boolean {
    return Boolean(this.spritesHouses);
  }
  public get templesLoaded(): boolean {
    return Boolean(this.spritesTemples);
  }
  public get obstaclesLoaded(): boolean {
    return Boolean(this.spritesObstacles);
  }
  public get predatorsLoaded(): boolean {
    return Boolean(this.spritesPredators);
  }
  public get didaDadiLoaded(): boolean {
    return Boolean(this.spritesDidaDadi);
  }
  public get trailPlatformsLoaded(): boolean {
    return Boolean(this.spritesTrailPlatforms);
  }
  public get terrainBiomesLoaded(): boolean {
    return Boolean(this.spritesTerrainBiomes);
  }

  public ensureGameLoaded(gameId: 'kafal-runner' | 'bhag-dida'): Promise<void> {
    return loadGameAssets(gameId).then(() => {});
  }
}

export const runnerAssets = new RunnerAssetsStore();
