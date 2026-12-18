export interface SpriteBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface SheetMetadata {
  boxes: Map<string, SpriteBox>;
}

const SHEET_GRID_CONFIG: Record<string, { rows: number; cols: number }> = {
  '/assets/shared/sprites-scenery.png': { rows: 3, cols: 4 },
  '/assets/shared/sprites-obstacles.png': { rows: 2, cols: 4 },
  '/assets/shared/sprites-predators.png': { rows: 3, cols: 3 },
};

const sheetMetaCache = new WeakMap<HTMLImageElement, SheetMetadata>();
const mirrorBackdropCache = new WeakMap<HTMLImageElement, HTMLCanvasElement>();

function scanSheetBoxes(
  img: HTMLImageElement,
  rows: number,
  cols: number,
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
  const data = octx.getImageData(0, 0, w, h).data;
  const step = 3;

  // 1. Discover contiguous horizontal sprite bands (handles uneven vertical margins)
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
      if (y - bandStart > 120) {
        yBands.push([Math.max(0, bandStart - step), Math.min(h, y + step)]);
      }
    }
  }
  if (inY && h - bandStart > 120) {
    yBands.push([Math.max(0, bandStart - step), h]);
  }

  // 2. Within each row band, discover contiguous horizontal columns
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
          if (x - colStart > 80) {
            xBands.push([Math.max(0, colStart - step), Math.min(w, x + step)]);
          }
        }
      }
      if (inX && w - colStart > 80) {
        xBands.push([Math.max(0, colStart - step), w]);
      }

      for (let c = 0; c < Math.min(cols, xBands.length); c++) {
        const [x0, x1] = xBands[c];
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
            x: Math.max(0, minX - 2),
            y: Math.max(0, minY - 2),
            w: Math.min(w - minX + 2, maxX - minX + 5),
            h: Math.min(h - minY + 2, maxY - minY + 5),
          });
        }
      }
    }
    return { boxes };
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

  return { boxes };
}

function getSheetMetadata(
  img: HTMLImageElement,
  rows: number,
  cols: number,
): SheetMetadata {
  const cached = sheetMetaCache.get(img);
  if (cached) return cached;
  const meta = scanSheetBoxes(img, rows, cols);
  sheetMetaCache.set(img, meta);
  return meta;
}

/**
 * Draws a sprite cell from a grid-based sprite sheet with crisp nearest-neighbor scaling.
 * Computes dynamic cell sizes from naturalWidth/cols and naturalHeight/rows, and uses
 * scanned tight sprite bounds so every prop aligns flush with the ground line.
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

  const rx = Math.round(dx);
  const ry = Math.round(dy);
  const rw = Math.round(dw);
  const rh = Math.round(dh);

  ctx.imageSmoothingEnabled = false;
  if (!flipX) {
    ctx.drawImage(img, sx, sy, sw, sh, rx, ry, rw, rh);
    return;
  }

  ctx.save();
  ctx.translate(rx + rw, ry);
  ctx.scale(-1, 1);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, rw, rh);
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
 * Builds a seamless horizontally mirror-tiled version of a 16:9 backdrop image
 * (with bottom-right corner mark patched) so 0.1x parallax scrolling never shows a seam.
 */
export function getSeamlessBackdrop(img: HTMLImageElement): HTMLCanvasElement | null {
  if (!img.complete || img.naturalWidth <= 0 || img.naturalHeight <= 0) return null;
  const cached = mirrorBackdropCache.get(img);
  if (cached) return cached;

  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const c = document.createElement('canvas');
  c.width = w * 2;
  c.height = h;
  const cctx = c.getContext('2d');
  if (!cctx) return null;

  cctx.imageSmoothingEnabled = false;
  // Left half: original image with bottom-right corner mark patched
  cctx.drawImage(img, 0, 0);
  if (w >= 2600 && h >= 1480) {
    cctx.drawImage(img, 2100, 1340, 220, 172, 2468, 1340, 220, 172);
  }

  // Right half: horizontally mirrored image with mirrored corner patched
  cctx.save();
  cctx.translate(w * 2, 0);
  cctx.scale(-1, 1);
  cctx.drawImage(img, 0, 0);
  if (w >= 2600 && h >= 1480) {
    cctx.drawImage(img, 2100, 1340, 220, 172, 2468, 1340, 220, 172);
  }
  cctx.restore();

  mirrorBackdropCache.set(img, c);
  return c;
}

class RunnerAssetsStore {
  public bgDayTrail: HTMLImageElement | null = null;
  public bgDuskTrail: HTMLImageElement | null = null;
  public spritesScenery: HTMLImageElement | null = null;
  public spritesObstacles: HTMLImageElement | null = null;
  public spritesPredators: HTMLImageElement | null = null;

  public bgDayLoaded = false;
  public bgDuskLoaded = false;
  public sceneryLoaded = false;
  public obstaclesLoaded = false;
  public predatorsLoaded = false;

  private started = false;

  public ensureLoaded(): void {
    if (this.started || typeof Image === 'undefined') return;
    this.started = true;

    this.bgDayTrail = this.loadImage('/assets/shared/bg-day-trail.png', () => {
      this.bgDayLoaded = true;
    });
    this.bgDuskTrail = this.loadImage('/assets/shared/bg-dusk-trail.png', () => {
      this.bgDuskLoaded = true;
    });
    this.spritesScenery = this.loadImage('/assets/shared/sprites-scenery.png', (img) => {
      const cfg = SHEET_GRID_CONFIG['/assets/shared/sprites-scenery.png'];
      getSheetMetadata(img, cfg.rows, cfg.cols);
      this.sceneryLoaded = true;
    });
    this.spritesObstacles = this.loadImage('/assets/shared/sprites-obstacles.png', (img) => {
      const cfg = SHEET_GRID_CONFIG['/assets/shared/sprites-obstacles.png'];
      getSheetMetadata(img, cfg.rows, cfg.cols);
      this.obstaclesLoaded = true;
    });
    this.spritesPredators = this.loadImage('/assets/shared/sprites-predators.png', (img) => {
      const cfg = SHEET_GRID_CONFIG['/assets/shared/sprites-predators.png'];
      getSheetMetadata(img, cfg.rows, cfg.cols);
      this.predatorsLoaded = true;
    });
  }

  private loadImage(
    src: string,
    onLoad: (img: HTMLImageElement) => void,
  ): HTMLImageElement {
    const img = new Image();
    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        onLoad(img);
      }
    };
    img.src = src;
    return img;
  }
}

export const runnerAssets = new RunnerAssetsStore();
