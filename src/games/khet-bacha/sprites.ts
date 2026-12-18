import { khetBachaAssets, type CachedSprite, type SpriteKey } from './assets';
import { LOGICAL_WIDTH, type SceneLayout, type TerraceRowLayout } from './constants';
import type { CropPatch, Invader } from './types';

function drawCachedSprite(
  ctx: CanvasRenderingContext2D,
  sprite: CachedSprite,
  cx: number,
  bottomY: number,
  flipX = false,
  flashWhite = false,
  rotation = 0,
): void {
  const img = flashWhite ? sprite.flash : sprite.normal;
  const rx = Math.round(cx);
  const ry = Math.round(bottomY);

  if (!flipX && rotation === 0) {
    ctx.drawImage(img, rx - Math.round(sprite.w / 2), ry - sprite.h);
    return;
  }

  ctx.save();
  ctx.translate(rx, ry - Math.round(sprite.h / 2));
  if (rotation !== 0) ctx.rotate(rotation);
  if (flipX) ctx.scale(-1, 1);
  ctx.drawImage(img, -Math.round(sprite.w / 2), -Math.round(sprite.h / 2));
  ctx.restore();
}

// ============================================================================
// PROCEDURAL FALLBACK BACKDROP (used only during initial ms before bg.png loads)
// ============================================================================

export function drawSkyAndPeaks(
  ctx: CanvasRenderingContext2D,
  layout: SceneLayout,
): void {
  ctx.fillStyle = '#67AEDC';
  ctx.fillRect(0, layout.skyTop, LOGICAL_WIDTH, layout.skyHeight);
  ctx.fillStyle = '#4B6485';
  ctx.fillRect(0, layout.wallTopY - 20, LOGICAL_WIDTH, 20);
  ctx.fillStyle = '#6E685E';
  ctx.fillRect(0, layout.wallTopY, LOGICAL_WIDTH, layout.wallHeight);
}

export function drawTerraceFallback(
  ctx: CanvasRenderingContext2D,
  row: TerraceRowLayout,
  highlighted: boolean,
): void {
  if (highlighted) {
    ctx.fillStyle = 'rgba(244, 180, 26, 0.22)';
    ctx.fillRect(0, row.top, LOGICAL_WIDTH, row.soilBottom - row.top);
  }
}

// ============================================================================
// CROPS (from spritesheet..png)
// ============================================================================

const CROP_SPRITE_MAP: Record<CropPatch['kind'], { key: SpriteKey; h: number }> = {
  mandua: { key: 'cropMandua', h: 38 },
  saag: { key: 'cropSaag', h: 32 },
  veg: { key: 'cropVeg', h: 32 },
  jhangora: { key: 'cropJhangora', h: 38 },
};

export function drawCropPatch(
  ctx: CanvasRenderingContext2D,
  patch: CropPatch,
  row: TerraceRowLayout,
  timeMs: number,
): void {
  const swayX = Math.round(Math.sin(timeMs * 0.0028 + patch.id * 0.9) * 1);
  const shakeX = patch.shakeTimer > 0 ? Math.round(Math.sin(timeMs * 0.09) * 2) : 0;
  const cx = Math.round(patch.x) + shakeX;
  const baseY = row.groundY + 2;

  if (patch.hp <= 0) {
    // Trampled dirt & chewed stub on top of bg.png soil
    ctx.fillStyle = 'rgba(42, 24, 12, 0.72)';
    ctx.fillRect(cx - 12, baseY - 4, 24, 5);
    ctx.fillStyle = '#6B512D';
    ctx.fillRect(cx - 6, baseY - 7, 3, 4);
    ctx.fillRect(cx + 3, baseY - 6, 3, 3);
    return;
  }

  if (patch.regrowFlashTimer > 0) {
    ctx.fillStyle = 'rgba(114, 176, 67, 0.35)';
    ctx.fillRect(cx - 16, baseY - 30, 32, 30);
  }

  // Ground contact shadow
  ctx.fillStyle = 'rgba(22, 12, 6, 0.35)';
  ctx.fillRect(cx - 14, baseY - 2, 28, 4);

  const spec = CROP_SPRITE_MAP[patch.kind];
  const sprite = khetBachaAssets.getSprite(spec.key, spec.h);
  if (!sprite) {
    ctx.fillStyle = patch.kind === 'mandua' ? '#D97706' : '#4A7C59';
    ctx.fillRect(cx - 10, baseY - 18, 20, 18);
    return;
  }

  const nibbled = patch.hp < patch.maxHp;
  const flipX = patch.col % 2 === 1;

  if (nibbled) {
    // Half-eaten crop: shorter clipped cluster
    const drawW = Math.round(sprite.w * 0.84);
    const drawH = Math.round(sprite.h * 0.7);
    ctx.save();
    ctx.translate(cx, baseY);
    if (flipX) ctx.scale(-1, 1);
    ctx.drawImage(sprite.normal, -Math.round(drawW / 2), -drawH, drawW, drawH);
    ctx.restore();
  } else {
    drawCachedSprite(ctx, sprite, cx + swayX, baseY, flipX, false);
  }
}

// ============================================================================
// INVADERS, DIDA & PROJECTILES (from spritesheet..png)
// ============================================================================

export function getInvaderHeight(kind: Invader['kind']): number {
  if (kind === 'cow') return 38;
  if (kind === 'monkey') return 30;
  return 32;
}

export function getInvaderY(inv: Invader, layout: SceneLayout): number {
  const { rows } = layout;
  const fromY = rows[inv.fromRow]?.groundY ?? rows[0].groundY;
  const toY = rows[inv.toRow]?.groundY ?? fromY;

  let baseGroundY = toY;
  let arcOffset = 0;
  if (inv.behavior === 'hop' && inv.hopDuration > 0) {
    const t = Math.min(1, Math.max(0, inv.hopProgress / inv.hopDuration));
    baseGroundY = fromY + (toY - fromY) * t;
    arcOffset = -Math.sin(t * Math.PI) * 34;
  } else {
    baseGroundY = rows[inv.row]?.groundY ?? fromY;
  }

  return Math.round(baseGroundY - getInvaderHeight(inv.kind) + arcOffset);
}

export function drawInvader(
  ctx: CanvasRenderingContext2D,
  inv: Invader,
  layout: SceneLayout,
  timeMs: number,
): void {
  const h = getInvaderHeight(inv.kind);
  const munchBob =
    inv.behavior === 'munch' ? Math.round(Math.abs(Math.sin(timeMs * 0.014)) * 2) : 0;
  const topY = getInvaderY(inv, layout) + munchBob;
  const bottomY = topY + h;
  const flashWhite = inv.hitFlashTimer > 0 && Math.floor(timeMs / 45) % 2 === 0;
  const flipX = inv.dir === -1;
  const animStep = Math.floor((timeMs + inv.animSeed * 120) / 145) % 2;

  let key: SpriteKey;
  if (inv.kind === 'cow') {
    if (inv.behavior === 'munch') key = 'cowMunch';
    else key = animStep === 0 ? 'cowIdle' : 'cowWalk';
  } else if (inv.kind === 'monkey') {
    if (inv.carryingLoot || inv.behavior === 'bolt') key = 'monkeyCarry';
    else if (inv.behavior === 'hop') key = 'monkeyLeap';
    else key = animStep === 0 ? 'monkeyIdle' : 'monkeyLeap';
  } else {
    if (inv.behavior === 'charge-warn') key = 'boarStand';
    else key = animStep === 0 ? 'boarStand' : 'boarCharge';
  }

  const sprite = khetBachaAssets.getSprite(key, h);
  const width = sprite?.w ?? 40;

  // Ground shadow
  ctx.fillStyle = 'rgba(22, 15, 29, 0.34)';
  ctx.fillRect(
    Math.round(inv.x - width * 0.34),
    bottomY - munchBob - 3,
    Math.round(width * 0.68),
    4,
  );

  // Boar charge dust puffs
  if (inv.kind === 'boar' && (inv.behavior === 'enter' || inv.behavior === 'charge-warn')) {
    const dustX = Math.round(inv.x - inv.dir * (width * 0.48));
    ctx.fillStyle = 'rgba(239, 233, 222, 0.55)';
    ctx.fillRect(dustX - 3, bottomY - 9, 6, 4);
    ctx.fillRect(dustX - inv.dir * 6, bottomY - 12, 4, 3);
  }

  if (sprite) {
    drawCachedSprite(ctx, sprite, inv.x, bottomY, flipX, flashWhite);
  } else {
    ctx.fillStyle = flashWhite ? '#FFF6E5' : '#8D522E';
    ctx.fillRect(Math.round(inv.x - 16), topY, 32, h);
  }

  // Boar charge telegraph exclamation mark
  if (inv.behavior === 'charge-warn') {
    const blink = Math.floor(timeMs / 90) % 2 === 0;
    ctx.fillStyle = '#160F1D';
    ctx.fillRect(Math.round(inv.x) - 3, topY - 16, 6, 13);
    ctx.fillStyle = blink ? '#F4B41A' : '#E0243C';
    ctx.fillRect(Math.round(inv.x) - 2, topY - 15, 4, 7);
    ctx.fillRect(Math.round(inv.x) - 2, topY - 6, 4, 2);
  }

  // Thin crisp HP bar ONLY shown after taking damage
  if (inv.behavior !== 'flee' && inv.hp < inv.maxHp && inv.hp > 0) {
    const barW = 24;
    const bx = Math.round(inv.x - barW / 2);
    const by = topY - 6;
    ctx.fillStyle = '#160F1D';
    ctx.fillRect(bx - 1, by - 1, barW + 2, 4);
    const fillW = Math.max(2, Math.round((barW * inv.hp) / inv.maxHp));
    ctx.fillStyle = '#F4B41A';
    ctx.fillRect(bx, by, fillW, 2);
  }

  // Subtle thin munch progress bar when actively eating crops
  if (inv.behavior === 'munch' && inv.munchDuration > 0) {
    const ratio = Math.min(1, inv.munchTimer / inv.munchDuration);
    const barW = 24;
    const bx = Math.round(inv.x - barW / 2);
    const by = inv.hp < inv.maxHp ? topY - 11 : topY - 6;
    ctx.fillStyle = '#160F1D';
    ctx.fillRect(bx - 1, by - 1, barW + 2, 4);
    ctx.fillStyle = ratio > 0.65 ? '#E0243C' : '#D97706';
    ctx.fillRect(bx, by, Math.max(2, Math.round(barW * ratio)), 2);
  }
}

export function drawDidaFromSheet(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  feetY: number,
  flipX: boolean,
  isMoving: boolean,
  isThrowing: boolean,
  flashWhite: boolean,
  timeMs: number,
  character: 'dida' | 'dadi' = 'dida',
): boolean {
  let key: SpriteKey = character === 'dadi' ? 'dadiIdle' : 'didaIdle';
  if (isThrowing) {
    key = character === 'dadi' ? 'dadiThrow' : 'didaThrow';
  } else if (isMoving) {
    const walkKey: SpriteKey = character === 'dadi' ? 'dadiWalk' : 'didaWalk';
    const idleKey: SpriteKey = character === 'dadi' ? 'dadiIdle' : 'didaIdle';
    key = Math.floor(timeMs / 130) % 2 === 0 ? idleKey : walkKey;
  }

  const sprite = khetBachaAssets.getSprite(key, 64);
  if (!sprite) return false;

  const idleBob =
    !isMoving && !isThrowing ? Math.round(Math.sin(timeMs * 0.004) * 1) : 0;

  ctx.fillStyle = 'rgba(22, 15, 29, 0.35)';
  ctx.fillRect(Math.round(centerX) - 14, feetY - 2, 28, 4);

  drawCachedSprite(ctx, sprite, centerX, feetY + idleBob, flipX, flashWhite);
  return true;
}

export function drawPebble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
): void {
  const sprite = khetBachaAssets.getSprite('pebble', 10);
  if (sprite) {
    drawCachedSprite(ctx, sprite, x, y + 5, false, false);
    return;
  }
  const rx = Math.round(x);
  const ry = Math.round(y);
  ctx.fillStyle = '#160F1D';
  ctx.fillRect(rx - 4, ry - 4, 8, 8);
  ctx.fillStyle = '#9CA3AF';
  ctx.fillRect(rx - 3, ry - 3, 6, 6);
}

export function drawSpinningChappal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rotation: number,
): void {
  const sprite = khetBachaAssets.getSprite('chappal', 28);
  if (sprite) {
    drawCachedSprite(ctx, sprite, x, y + 14, false, false, rotation);
    return;
  }
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.rotate(rotation);
  ctx.fillStyle = '#2563EB';
  ctx.fillRect(-12, -5, 24, 10);
  ctx.restore();
}
