import { getAsset } from './assetLoader';
import { drawGridSprite, getGridSpriteAspect } from './runnerAssets';
import rawAtlas from './sprites.json';

export interface GridSpriteEntry {
  cell: readonly number[];
  anchorY?: number;
  notes?: string;
}

export interface RectSpriteEntry {
  rect: readonly number[];
  anchorY?: number;
  notes?: string;
}

export type AtlasSpriteEntry = GridSpriteEntry | RectSpriteEntry;

export interface SpriteSheetDef {
  sheet: string;
  grid: readonly number[] | null;
  notes?: string;
  sprites: Record<string, AtlasSpriteEntry>;
}

export type SpriteAtlasManifest = typeof rawAtlas;
export type SheetId = keyof SpriteAtlasManifest;
export type SpriteName<S extends SheetId> =
  keyof SpriteAtlasManifest[S]['sprites'] & string;

export const SPRITE_ATLAS_MANIFEST = rawAtlas;

export function getSheetDef<S extends SheetId>(
  sheetId: S,
): SpriteAtlasManifest[S] {
  return SPRITE_ATLAS_MANIFEST[sheetId];
}

export function getSheetAssetKey<S extends SheetId>(sheetId: S): string {
  return SPRITE_ATLAS_MANIFEST[sheetId].sheet;
}

export function getSpriteDef<S extends SheetId, N extends SpriteName<S>>(
  sheetId: S,
  spriteName: N,
): AtlasSpriteEntry {
  const sprites = SPRITE_ATLAS_MANIFEST[sheetId].sprites as Record<
    string,
    AtlasSpriteEntry
  >;
  return sprites[spriteName];
}

export function getAtlasSpriteAspect<S extends SheetId, N extends SpriteName<S>>(
  sheetId: S,
  spriteName: N,
): number {
  const def = SPRITE_ATLAS_MANIFEST[sheetId] as SpriteSheetDef;
  const entry = getSpriteDef(sheetId, spriteName);
  if ('rect' in entry) {
    const [, , w, h] = entry.rect;
    return h > 0 ? w / h : 1;
  }
  if (!def.grid) return 1;
  const img = getAsset(def.sheet);
  if (!img) return 1;
  return getGridSpriteAspect(img, def.grid[0], def.grid[1], entry.cell[0], entry.cell[1]);
}

/**
 * Draws a sprite defined in `src/shared/sprites.json`.
 * For grid-based sheets, delegates to `drawGridSprite()` using the manifest's grid & cell.
 * For rect-packed sheets (like `khet_bacha`), slices the explicit `[x, y, w, h]` rectangle.
 */
export function drawAtlasSprite<S extends SheetId, N extends SpriteName<S>>(
  ctx: CanvasRenderingContext2D,
  sheetId: S,
  spriteName: N,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  options?: { flipX?: boolean; applyAnchorY?: boolean },
): boolean {
  const def = SPRITE_ATLAS_MANIFEST[sheetId] as SpriteSheetDef;
  const img = getAsset(def.sheet);
  if (!img || !img.complete || img.naturalWidth <= 0) return false;

  const entry = getSpriteDef(sheetId, spriteName);
  const flipX = options?.flipX ?? false;
  const anchorOffset = options?.applyAnchorY
    ? Math.round(dh * (entry.anchorY ?? 1.0))
    : 0;
  const drawY = dy - anchorOffset;

  if ('rect' in entry) {
    const [sx, sy, sw, sh] = entry.rect;
    const rx = Math.round(dx);
    const ry = Math.round(drawY);
    const rw = Math.round(dw);
    const rh = Math.round(dh);
    ctx.imageSmoothingEnabled = false;
    if (!flipX) {
      ctx.drawImage(img, sx, sy, sw, sh, rx, ry, rw, rh);
    } else {
      ctx.save();
      ctx.translate(rx + rw, ry);
      ctx.scale(-1, 1);
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, rw, rh);
      ctx.restore();
    }
    return true;
  }

  if (!def.grid) return false;
  drawGridSprite(
    ctx,
    img,
    def.grid[0],
    def.grid[1],
    entry.cell[0],
    entry.cell[1],
    dx,
    drawY,
    dw,
    dh,
    flipX,
  );
  return true;
}
