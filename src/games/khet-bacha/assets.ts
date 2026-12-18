export interface SpriteRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const SPRITE_ATLAS = {
  didaIdle: { x: 157, y: 30, w: 215, h: 339 },
  didaWalk: { x: 645, y: 33, w: 247, h: 333 },
  didaThrow: { x: 1112, y: 43, w: 371, h: 323 },
  dadiIdle: { x: 149, y: 421, w: 219, h: 332 },
  dadiWalk: { x: 650, y: 426, w: 238, h: 326 },
  dadiThrow: { x: 1142, y: 433, w: 303, h: 319 },
  cowIdle: { x: 49, y: 810, w: 428, h: 286 },
  cowWalk: { x: 539, y: 810, w: 453, h: 287 },
  cowMunch: { x: 1070, y: 843, w: 432, h: 254 },
  monkeyIdle: { x: 115, y: 1164, w: 282, h: 233 },
  monkeyLeap: { x: 564, y: 1151, w: 375, h: 235 },
  monkeyCarry: { x: 1065, y: 1193, w: 410, h: 201 },
  boarStand: { x: 63, y: 1453, w: 387, h: 240 },
  boarCharge: { x: 549, y: 1457, w: 444, h: 228 },
  cropMandua: { x: 38, y: 1756, w: 274, h: 254 },
  cropSaag: { x: 372, y: 1783, w: 279, h: 215 },
  cropVeg: { x: 704, y: 1806, w: 300, h: 204 },
  cropJhangora: { x: 1072, y: 1757, w: 255, h: 252 },
  pebble: { x: 1500, y: 1850, w: 76, h: 60 },
  chappal: { x: 1806, y: 1811, w: 178, h: 173 },
} as const satisfies Record<string, SpriteRect>;

export type SpriteKey = keyof typeof SPRITE_ATLAS;

export interface CachedSprite {
  normal: HTMLCanvasElement;
  flash: HTMLCanvasElement;
  w: number;
  h: number;
}

class KhetBachaAssetStore {
  private bgImg: HTMLImageElement | null = null;
  private sheetImg: HTMLImageElement | null = null;
  private bgLoaded = false;
  private sheetLoaded = false;
  private spriteCache = new Map<string, CachedSprite>();
  private bgCacheKey = '';
  private bgCacheCanvas: HTMLCanvasElement | null = null;
  private loadingStarted = false;

  public ensureLoaded(): void {
    if (this.loadingStarted || typeof Image === 'undefined') return;
    this.loadingStarted = true;

    const bg = new Image();
    bg.onload = () => {
      this.bgLoaded = bg.naturalWidth > 0;
      this.bgCacheKey = '';
      this.bgCacheCanvas = null;
    };
    bg.src = '/assets/khet-bacha/bg.png';
    this.bgImg = bg;

    const sheet = new Image();
    sheet.onload = () => {
      this.sheetLoaded = sheet.naturalWidth > 0;
      this.spriteCache.clear();
    };
    sheet.src = '/assets/khet-bacha/spritesheet..png';
    this.sheetImg = sheet;
  }

  public isReady(): boolean {
    return this.bgLoaded && this.sheetLoaded;
  }

  public getBackgroundCanvas(
    targetW: number,
    targetH: number,
    srcY: number,
    srcH: number,
  ): HTMLCanvasElement | null {
    if (!this.bgLoaded || !this.bgImg) return null;

    const key = `${targetW}x${targetH}:${Math.round(srcY)}:${Math.round(srcH)}`;
    if (this.bgCacheCanvas && this.bgCacheKey === key) {
      return this.bgCacheCanvas;
    }

    const c = document.createElement('canvas');
    c.width = targetW;
    c.height = targetH;
    const cctx = c.getContext('2d');
    if (!cctx) return null;

    cctx.imageSmoothingEnabled = true;
    cctx.imageSmoothingQuality = 'high';

    const imgW = this.bgImg.naturalWidth;
    const imgH = this.bgImg.naturalHeight;
    const clampedSrcY = Math.max(0, Math.min(imgH - 10, srcY));
    const clampedSrcH = Math.max(10, Math.min(imgH - clampedSrcY, srcH));

    cctx.drawImage(
      this.bgImg,
      0,
      clampedSrcY,
      imgW,
      clampedSrcH,
      0,
      0,
      targetW,
      targetH,
    );

    // Cleanly patch the tiny bottom-right corner mark if it lies inside the rendered frame
    const markTopBgY = 2540;
    const markBotBgY = 2616;
    if (clampedSrcY + clampedSrcH > markTopBgY) {
      const scaleX = targetW / imgW;
      const scaleY = targetH / clampedSrcH;
      const dx = Math.floor(1360 * scaleX);
      const dy = Math.floor((markTopBgY - clampedSrcY) * scaleY);
      const dw = Math.ceil(95 * scaleX);
      const dh = Math.ceil((markBotBgY - markTopBgY) * scaleY);
      cctx.drawImage(
        this.bgImg,
        1120,
        markTopBgY,
        95,
        markBotBgY - markTopBgY,
        dx,
        dy,
        dw,
        dh,
      );
    }

    this.bgCacheKey = key;
    this.bgCacheCanvas = c;
    return c;
  }

  public getSprite(key: SpriteKey, targetH: number): CachedSprite | null {
    if (!this.sheetLoaded || !this.sheetImg) return null;

    const rect = SPRITE_ATLAS[key];
    const targetW = Math.max(1, Math.round((rect.w / rect.h) * targetH));
    const cacheKey = `${key}:${targetW}x${targetH}`;
    const existing = this.spriteCache.get(cacheKey);
    if (existing) return existing;

    const normal = document.createElement('canvas');
    normal.width = targetW;
    normal.height = targetH;
    const nctx = normal.getContext('2d');
    if (!nctx) return null;

    nctx.imageSmoothingEnabled = true;
    nctx.imageSmoothingQuality = 'high';
    nctx.drawImage(
      this.sheetImg,
      rect.x,
      rect.y,
      rect.w,
      rect.h,
      0,
      0,
      targetW,
      targetH,
    );

    const flash = document.createElement('canvas');
    flash.width = targetW;
    flash.height = targetH;
    const fctx = flash.getContext('2d');
    if (fctx) {
      fctx.drawImage(normal, 0, 0);
      fctx.globalCompositeOperation = 'source-in';
      fctx.fillStyle = '#FFF6E5';
      fctx.fillRect(0, 0, targetW, targetH);
    }

    const entry: CachedSprite = { normal, flash, w: targetW, h: targetH };
    this.spriteCache.set(cacheKey, entry);
    return entry;
  }
}

export const khetBachaAssets = new KhetBachaAssetStore();
