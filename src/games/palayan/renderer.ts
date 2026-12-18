import { ASSET_KEYS, getAsset } from '../../shared/assetLoader';
import {
  drawGridSprite,
  getGridSpriteAspect,
} from '../../shared/runnerAssets';
import {
  type ActiveCloud,
  drawContactShadow,
  drawParallaxBackdropLayer,
  drawParallaxCloudsLayer,
} from '../../shared/runnerScenery';
import {
  DIDA_HEIGHT,
  EAVES_X,
  HOUSE_CENTER_X,
  LANTERN_X,
  LOGICAL_WIDTH,
  MANDUA_X,
  STATION_TARGETS,
} from './constants';
import type {
  BoarEntity,
  PalayanRenderState,
  StationIndex,
} from './types';

const SRC_PALAYAN = ASSET_KEYS.spritesPalayan;
const SRC_DIDA_DADI = ASSET_KEYS.spritesDidaDadi;
const SRC_HOUSES = ASSET_KEYS.spritesHouses;
const SRC_TEMPLES = ASSET_KEYS.spritesTemples;
const SRC_BG_DAY = ASSET_KEYS.bgDayTrail;
const SRC_BG_DUSK = ASSET_KEYS.bgDuskTrail;
const SRC_TRAIL_PLATFORMS = ASSET_KEYS.spritesTrailPlatforms;

export function renderPalayan(
  ctx: CanvasRenderingContext2D,
  state: PalayanRenderState,
): void {
  const { logicalHeight, groundY, duskFactor } = state;

  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, LOGICAL_WIDTH, logicalHeight);
  ctx.save();
  ctx.translate(Math.round(state.shakeX), Math.round(state.shakeY));

  const bgDay = getAsset(SRC_BG_DAY);
  const bgDusk = getAsset(SRC_BG_DUSK);
  const housesImg = getAsset(SRC_HOUSES);
  const templesImg = getAsset(SRC_TEMPLES);
  const palayanImg = getAsset(SRC_PALAYAN);
  const didaImg = getAsset(SRC_DIDA_DADI);
  const trailImg = getAsset(SRC_TRAIL_PLATFORMS);

  // 1. Sky & Himalayan Ridge crossfading from Daylight to Dusk (shared with Bhag Dida / Kafal Runner)
  drawValleyBackdrop(ctx, bgDay, bgDusk, groundY, duskFactor);

  // 1b. Drifting Sky Clouds (shared Bhag Dida sky element for tall mobile viewports)
  if (!drawParallaxCloudsLayer(ctx, state.sceneryClouds, groundY)) {
    drawFallbackClouds(ctx, state.sceneryClouds, groundY);
  }

  // 2. Distant Neighboring Ridge (Temple + Cottages whose window lights dim out over 3 seasons)
  drawDistantRidgeVillage(
    ctx,
    housesImg,
    templesImg,
    groundY,
    duskFactor,
    state.litNeighborWindows,
    state.timeMs,
  );

  // Subtle twilight atmosphere veil down to groundY
  if (duskFactor > 0.04) {
    ctx.fillStyle = `rgba(14, 16, 36, ${(duskFactor * 0.42).toFixed(2)})`;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, groundY);
  }

  // 3. Chamoli Two-Story Stone House anchored flush onto the courtyard ground
  drawChamoliHomestead(
    ctx,
    housesImg,
    groundY,
    state.lanternLight,
    duskFactor,
    state.timeMs,
  );

  // 4. Courtyard Earth & Retaining Wall Floor
  drawCourtyardGround(ctx, trailImg, groundY, logicalHeight, duskFactor);

  // 5. Three Interactive Homestead Stations
  drawManduaStation(ctx, palayanImg, groundY, state.cropHealth, state.activeStation === 0);
  drawEavesStation(
    ctx,
    palayanImg,
    groundY,
    state.rainActive,
    state.bucketPlaced,
    state.bucketFill,
    state.activeStation === 1,
    state.timeMs,
  );
  drawLanternStation(
    ctx,
    palayanImg,
    groundY,
    state.lanternLight,
    state.activeStation === 2,
    state.timeMs,
  );

  // 6. Wild Boars sneaking toward the Mandua patch
  for (const boar of state.boars) {
    drawBoar(ctx, palayanImg, boar, state.timeMs);
  }

  // 7. Flying Pebbles
  for (const pebble of state.pebbles) {
    ctx.fillStyle = '#160F1D';
    ctx.fillRect(Math.round(pebble.x) - 2, Math.round(pebble.y) - 2, 5, 5);
    ctx.fillStyle = '#B8AEA0';
    ctx.fillRect(Math.round(pebble.x) - 1, Math.round(pebble.y) - 1, 3, 3);
  }

  // 8. Dida / Dadi Character anchored on the courtyard
  drawCourtyardCharacter(ctx, didaImg, state);

  // 9. Rain Streaks (during rain gusts)
  if (state.rainDrops.length > 0) {
    ctx.fillStyle = 'rgba(186, 220, 245, 0.65)';
    for (const drop of state.rainDrops) {
      ctx.fillRect(Math.round(drop.x), Math.round(drop.y), 1, drop.len);
    }
  }

  // 10. Particles & Floating Callouts ("Hat!", "+25", etc.)
  for (const p of state.particles) {
    ctx.fillStyle = p.color;
    ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
  }

  for (const c of state.callouts) {
    ctx.font = 'bold 8px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#160F1D';
    ctx.fillText(c.text, Math.round(c.x) + 1, Math.round(c.y) + 1);
    ctx.fillStyle = c.color;
    ctx.fillText(c.text, Math.round(c.x), Math.round(c.y));
    ctx.textAlign = 'left';
  }

  // 11. Subtle Courtyard Station Action Prompts below groundY
  drawStationTouchStrip(ctx, groundY, logicalHeight, state);

  // 12. Top HUD Bar (Season + Mandua + Bucket + Lantern Warmth)
  drawTopHud(ctx, palayanImg, state);

  // 13. Phone-Call Interlude Card between seasons
  if (state.phase === 'interlude' && state.interludeCard) {
    drawPhoneCallInterlude(ctx, logicalHeight, state);
  }

  // 14. Idle Start Banner
  if (state.phase === 'idle') {
    drawIdleBanner(ctx, logicalHeight, state.timeMs);
  }

  ctx.restore();
}

function drawValleyBackdrop(
  ctx: CanvasRenderingContext2D,
  bgDay: HTMLImageElement | undefined,
  bgDusk: HTMLImageElement | undefined,
  groundY: number,
  duskFactor: number,
): void {
  // Exact sky-band colors from Bhag Dida (#3B3E67) and Kafal Runner (#69B1E1)
  ctx.fillStyle = duskFactor > 0.5 ? '#3B3E67' : '#69B1E1';
  ctx.fillRect(0, 0, LOGICAL_WIDTH, groundY + 4);

  if (bgDay) {
    drawParallaxBackdropLayer(
      ctx,
      bgDay,
      true,
      0,
      groundY,
      LOGICAL_WIDTH,
      '#69B1E1',
    );
  }

  const duskAlpha = Math.min(1, duskFactor);
  if (bgDusk && duskAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = duskAlpha;
    drawParallaxBackdropLayer(
      ctx,
      bgDusk,
      true,
      0,
      groundY,
      LOGICAL_WIDTH,
      '#3B3E67',
    );
    ctx.restore();
  }
}

function drawFallbackClouds(
  ctx: CanvasRenderingContext2D,
  clouds: readonly ActiveCloud[],
  groundY: number,
): void {
  ctx.fillStyle = 'rgba(255, 246, 229, 0.68)';
  for (const c of clouds) {
    const cx = Math.round(c.x);
    const cy = Math.round(groundY * c.yRatio);
    ctx.fillRect(cx, cy, 32, 5);
    ctx.fillRect(cx + 6, cy - 5, 18, 5);
  }
}

function drawDistantRidgeVillage(
  ctx: CanvasRenderingContext2D,
  housesImg: HTMLImageElement | undefined,
  templesImg: HTMLImageElement | undefined,
  groundY: number,
  duskFactor: number,
  litNeighborWindows: number,
  timeMs: number,
): void {
  ctx.save();
  ctx.globalAlpha = 0.58;

  if (templesImg) {
    const aspect = getGridSpriteAspect(templesImg, 3, 2, 1, 0);
    const th = 38;
    const tw = Math.round(th * aspect);
    drawGridSprite(
      ctx,
      templesImg,
      3,
      2,
      1,
      0,
      22,
      Math.round(groundY - th - 14),
      tw,
      th,
    );
  }

  // Three distant neighbor cottages along the opposite hill ridge
  const neighborSpots = [
    { x: 96, y: groundY - 40, col: 1 },
    { x: 318, y: groundY - 44, col: 1 },
    { x: 348, y: groundY - 36, col: 0 },
  ];
  for (let i = 0; i < neighborSpots.length; i++) {
    const spot = neighborSpots[i];
    if (housesImg) {
      const aspect = getGridSpriteAspect(housesImg, 3, 2, 0, spot.col);
      const h = 26;
      const w = Math.round(h * aspect);
      drawGridSprite(ctx, housesImg, 3, 2, 0, spot.col, spot.x, spot.y, w, h);
    }

    // Lit amber window dots dim across Seasons 1 -> 2 -> 3
    if (i < litNeighborWindows) {
      const flicker = Math.floor((timeMs + i * 210) / 360) % 2 === 0 ? 0.9 : 0.72;
      const duskBoost = 0.35 + duskFactor * 0.65;
      ctx.save();
      ctx.globalAlpha = Math.min(1, flicker * duskBoost);
      ctx.fillStyle = '#F7B944';
      ctx.fillRect(spot.x + 11, spot.y + 13, 3, 3);
      ctx.fillRect(spot.x + 18, spot.y + 13, 3, 3);
      ctx.restore();
    }
  }
  ctx.restore();
}

function drawChamoliHomestead(
  ctx: CanvasRenderingContext2D,
  housesImg: HTMLImageElement | undefined,
  groundY: number,
  lanternLight: number,
  duskFactor: number,
  timeMs: number,
): void {
  const houseH = 112;
  const houseAspect = housesImg
    ? getGridSpriteAspect(housesImg, 3, 2, 0, 0)
    : 1.48;
  const houseW = Math.round(houseH * houseAspect);
  const hx = Math.round(HOUSE_CENTER_X - houseW / 2);
  const hy = Math.round(groundY - houseH + 8);

  drawContactShadow(ctx, HOUSE_CENTER_X, groundY + 1, houseW * 0.44, 5, 0.24);

  if (housesImg) {
    drawGridSprite(ctx, housesImg, 3, 2, 0, 0, hx, hy, houseW, houseH);
  } else {
    ctx.fillStyle = '#6B5E52';
    ctx.fillRect(hx + 8, hy + 28, houseW - 16, houseH - 36);
    ctx.fillStyle = '#4B525E';
    ctx.fillRect(hx, hy + 10, houseW, 20);
  }

  // Warm interior kerosene window glow scaling with lanternLight & dusk
  const warmthRatio = Math.max(0.15, lanternLight / 100);
  const flicker = 0.88 + Math.sin(timeMs * 0.011) * 0.12;
  const windowAlpha = Math.min(
    0.85,
    (0.16 + duskFactor * 0.55) * warmthRatio * flicker,
  );
  if (windowAlpha > 0.05) {
    ctx.save();
    ctx.fillStyle = `rgba(246, 178, 56, ${windowAlpha.toFixed(2)})`;
    // Ground-floor left & right carved windows on Chamoli house
    ctx.fillRect(HOUSE_CENTER_X - 31, groundY - 34, 9, 10);
    ctx.fillRect(HOUSE_CENTER_X + 26, groundY - 38, 8, 9);
    // Upper veranda doorway amber warmth
    ctx.fillRect(HOUSE_CENTER_X - 8, groundY - 62, 11, 14);
    ctx.restore();
  }
}

function drawCourtyardGround(
  ctx: CanvasRenderingContext2D,
  trailImg: HTMLImageElement | undefined,
  groundY: number,
  logicalHeight: number,
  duskFactor: number,
): void {
  const groundH = Math.max(24, logicalHeight - groundY);

  if (trailImg && trailImg.complete && trailImg.naturalWidth > 0) {
    // Deep earthen/stone backing beneath and behind tiles
    ctx.fillStyle = '#3B3028';
    ctx.fillRect(0, groundY, LOGICAL_WIDTH, groundH);
    ctx.fillStyle = '#2B221C';
    ctx.fillRect(0, groundY + 42, LOGICAL_WIDTH, Math.max(0, groundH - 42));

    // Row 2, Col 0 in sprites-trail-platforms.png: stone retaining wall with mud path & grass lip
    const tileW = 77;
    const tileH = 56;
    const tileY = groundY - 9;

    for (let x = 0; x < LOGICAL_WIDTH; x += tileW) {
      drawGridSprite(ctx, trailImg, 3, 5, 2, 0, x, tileY, tileW + 1, tileH);
    }

    // For taller portrait viewports, fill below the top retaining wall with subtle subsoil courses
    if (logicalHeight > tileY + tileH) {
      const startY = tileY + tileH - 1;
      for (let y = startY; y < logicalHeight; y += 16) {
        const offset = Math.floor((y - startY) / 16) % 2 === 0 ? 0 : 12;
        ctx.fillStyle = '#2E251F';
        ctx.fillRect(0, y, LOGICAL_WIDTH, 16);
        ctx.fillStyle = '#4A4038';
        for (let sx = -offset; sx < LOGICAL_WIDTH; sx += 24) {
          ctx.fillRect(sx + 1, y + 1, 21, 13);
        }
        ctx.fillStyle = '#5B5046';
        for (let sx = -offset; sx < LOGICAL_WIDTH; sx += 24) {
          ctx.fillRect(sx + 2, y + 1, 19, 2);
        }
      }
    }

    // Soft dusk tint over foreground courtyard floor
    if (duskFactor > 0.1) {
      ctx.fillStyle = `rgba(12, 14, 28, ${(duskFactor * 0.25).toFixed(2)})`;
      ctx.fillRect(0, groundY - 2, LOGICAL_WIDTH, groundH + 2);
    }
    return;
  }

  // Subtle top horizon stone edge (procedural fallback)
  ctx.fillStyle = '#5D534A';
  ctx.fillRect(0, groundY - 2, LOGICAL_WIDTH, 4);
  ctx.fillStyle = '#7A6C5E';
  ctx.fillRect(0, groundY - 2, LOGICAL_WIDTH, 1);

  // Courtyard soil & stone slabs
  ctx.fillStyle = '#4E3929';
  ctx.fillRect(0, groundY + 2, LOGICAL_WIDTH, groundH);
  ctx.fillStyle = '#3B2A1E';
  ctx.fillRect(0, groundY + 18, LOGICAL_WIDTH, Math.max(0, groundH - 18));

  // Stone path flagstones leading from Mandua patch to Doorstep
  ctx.fillStyle = '#6A6158';
  for (let x = 24; x < LOGICAL_WIDTH - 24; x += 26) {
    ctx.fillRect(x, groundY + 4, 16, 4);
    ctx.fillRect(x + 8, groundY + 11, 12, 3);
  }

  // Soft dusk tint over foreground courtyard floor
  if (duskFactor > 0.1) {
    ctx.fillStyle = `rgba(12, 14, 28, ${(duskFactor * 0.25).toFixed(2)})`;
    ctx.fillRect(0, groundY, LOGICAL_WIDTH, groundH);
  }
}

function drawManduaStation(
  ctx: CanvasRenderingContext2D,
  palayanImg: HTMLImageElement | undefined,
  groundY: number,
  cropHealth: number,
  isSelected: boolean,
): void {
  const h = 58;
  const aspect = palayanImg ? getGridSpriteAspect(palayanImg, 2, 2, 1, 1) : 1.12;
  const w = Math.round(h * aspect);
  const dx = Math.round(MANDUA_X - w / 2);
  const dy = Math.round(groundY - h + 8);

  drawContactShadow(ctx, MANDUA_X, groundY + 4, w * 0.44, 4, 0.24);

  if (palayanImg) {
    ctx.save();
    if (cropHealth < 40) {
      ctx.globalAlpha = 0.72;
    }
    drawGridSprite(ctx, palayanImg, 2, 2, 1, 1, dx, dy, w, h);
    ctx.restore();
  } else {
    ctx.fillStyle = '#687C38';
    ctx.fillRect(dx + 4, dy + 16, w - 8, h - 20);
  }

  if (isSelected) {
    ctx.fillStyle = 'rgba(244, 180, 26, 0.35)';
    ctx.fillRect(MANDUA_X - 18, groundY + 2, 36, 2);
  }
}

function drawEavesStation(
  ctx: CanvasRenderingContext2D,
  palayanImg: HTMLImageElement | undefined,
  groundY: number,
  rainActive: boolean,
  bucketPlaced: boolean,
  bucketFill: number,
  isSelected: boolean,
  timeMs: number,
): void {
  const h = 62;
  const aspect = palayanImg ? getGridSpriteAspect(palayanImg, 2, 2, 0, 1) : 0.98;
  const w = Math.round(h * aspect);
  const dx = Math.round(EAVES_X - w / 2);
  const dy = Math.round(groundY - h + 5);

  drawContactShadow(ctx, EAVES_X, groundY + 2, w * 0.4, 3.5, 0.22);

  if (palayanImg) {
    ctx.save();
    // Dim brass bucket slightly if not yet placed during a gust
    if (rainActive && !bucketPlaced) {
      ctx.globalAlpha = 0.78;
    }
    drawGridSprite(ctx, palayanImg, 2, 2, 0, 1, dx, dy, w, h);
    ctx.restore();
  } else {
    ctx.fillStyle = '#535C6B';
    ctx.fillRect(dx + 6, dy + 4, w - 12, 14);
    ctx.fillStyle = '#C49A45';
    ctx.fillRect(dx + 18, groundY - 14, 14, 14);
  }

  // Animated rain drips from leaky roof when storm gust is active
  if (rainActive) {
    const dropPhase = (timeMs * 0.012) % 1;
    const dropY1 = Math.round(dy + 22 + dropPhase * 24);
    const dropY2 = Math.round(dy + 24 + ((dropPhase + 0.5) % 1) * 24);
    ctx.fillStyle = '#89CFF0';
    ctx.fillRect(EAVES_X - 7, dropY1, 2, 4);
    ctx.fillRect(EAVES_X + 6, dropY2, 2, 4);
  }

  // Bucket fill indicator pill right above the brass bucket
  if (bucketPlaced && bucketFill > 6) {
    const barW = 28;
    const bx = Math.round(EAVES_X - barW / 2);
    const by = groundY - 30;
    ctx.fillStyle = 'rgba(22, 21, 19, 0.84)';
    ctx.fillRect(bx - 1, by - 1, barW + 2, 6);
    ctx.fillStyle =
      bucketFill >= 75 ? '#E5484D' : bucketFill >= 45 ? '#F4B41A' : '#63B3ED';
    ctx.fillRect(bx, by, Math.max(2, Math.round((barW * bucketFill) / 100)), 4);
  } else if (rainActive && !bucketPlaced) {
    const flash = Math.floor(timeMs / 250) % 2 === 0;
    ctx.font = 'bold 6px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = flash ? '#F4B41A' : '#EFE9DE';
    ctx.fillText('BUCKET!', EAVES_X, groundY - 28);
    ctx.textAlign = 'left';
  }

  if (isSelected) {
    ctx.fillStyle = 'rgba(244, 180, 26, 0.35)';
    ctx.fillRect(EAVES_X - 18, groundY + 2, 36, 2);
  }
}

function drawLanternStation(
  ctx: CanvasRenderingContext2D,
  palayanImg: HTMLImageElement | undefined,
  groundY: number,
  lanternLight: number,
  isSelected: boolean,
  timeMs: number,
): void {
  const h = 42;
  const aspect = palayanImg ? getGridSpriteAspect(palayanImg, 2, 2, 1, 0) : 0.96;
  const w = Math.round(h * aspect);
  const dx = Math.round(LANTERN_X - w / 2);
  const dy = Math.round(groundY - h + 4);

  // Warm kerosene glow radiating from lantern based on lanternLight
  const ratio = Math.max(0, lanternLight / 100);
  if (ratio > 0.04) {
    const pulse = 1 + Math.sin(timeMs * 0.01) * 0.07;
    const radius = Math.round((18 + ratio * 30) * pulse);
    const cy = dy + Math.round(h * 0.56);
    const glow = ctx.createRadialGradient(LANTERN_X, cy, 2, LANTERN_X, cy, radius);
    glow.addColorStop(0, `rgba(255, 198, 72, ${(0.45 * ratio).toFixed(2)})`);
    glow.addColorStop(0.55, `rgba(235, 134, 38, ${(0.18 * ratio).toFixed(2)})`);
    glow.addColorStop(1, 'rgba(235, 134, 38, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(LANTERN_X, cy, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  drawContactShadow(ctx, LANTERN_X, groundY + 2, w * 0.42, 3, 0.24);

  if (palayanImg) {
    ctx.save();
    if (lanternLight < 25) {
      ctx.globalAlpha = 0.72;
    }
    drawGridSprite(ctx, palayanImg, 2, 2, 1, 0, dx, dy, w, h);
    ctx.restore();
  } else {
    ctx.fillStyle = '#B87C38';
    ctx.fillRect(LANTERN_X - 7, groundY - 22, 14, 20);
  }

  if (lanternLight < 32 && Math.floor(timeMs / 260) % 2 === 0) {
    ctx.font = 'bold 6px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#F4B41A';
    ctx.fillText('OIL LOW', LANTERN_X, dy - 4);
    ctx.textAlign = 'left';
  }

  if (isSelected) {
    ctx.fillStyle = 'rgba(244, 180, 26, 0.35)';
    ctx.fillRect(LANTERN_X - 18, groundY + 2, 36, 2);
  }
}

function drawBoar(
  ctx: CanvasRenderingContext2D,
  palayanImg: HTMLImageElement | undefined,
  boar: BoarEntity,
  timeMs: number,
): void {
  const bob = Math.round(Math.abs(Math.sin(timeMs * 0.015 + boar.id)) * 2);
  const h = 30;
  const aspect = palayanImg ? getGridSpriteAspect(palayanImg, 2, 2, 0, 0) : 1.3;
  const w = Math.round(h * aspect);
  const bx = Math.round(boar.x - w / 2);
  const by = Math.round(boar.y - h + 4 - bob);

  drawContactShadow(ctx, boar.x, boar.y + 2, w * 0.4, 3, 0.28);

  if (palayanImg) {
    ctx.save();
    if (boar.hitFlash > 0) {
      ctx.globalAlpha = 0.55;
    }
    // (0,0) boar faces right; flip horizontally when moving/facing left
    drawGridSprite(
      ctx,
      palayanImg,
      2,
      2,
      0,
      0,
      bx,
      by,
      w,
      h,
      boar.dir === -1,
    );
    ctx.restore();
  } else {
    ctx.fillStyle = '#4A3628';
    ctx.fillRect(bx + 4, by + 6, w - 8, h - 8);
  }

  if (boar.hp > 0 && boar.hp < boar.maxHp) {
    ctx.fillStyle = '#160F1D';
    ctx.fillRect(Math.round(boar.x - 8), by - 5, 16, 4);
    ctx.fillStyle = '#E5484D';
    ctx.fillRect(
      Math.round(boar.x - 7),
      by - 4,
      Math.round((14 * boar.hp) / boar.maxHp),
      2,
    );
  }
}

function drawCourtyardCharacter(
  ctx: CanvasRenderingContext2D,
  didaImg: HTMLImageElement | undefined,
  state: PalayanRenderState,
): void {
  const feetY = state.groundY + 2;
  drawContactShadow(ctx, state.didaX, feetY, 12, 3, 0.34);

  if (!didaImg) {
    ctx.fillStyle = '#EFE9DE';
    ctx.fillRect(
      Math.round(state.didaX - 8),
      feetY - DIDA_HEIGHT,
      16,
      DIDA_HEIGHT,
    );
    return;
  }

  const charRow = state.character === 'dadi' ? 1 : 0;
  let col = 0; // idle
  if (state.throwTimer > 0) {
    col = 6; // throw pebble frame!
  } else if (state.didaMoving) {
    col = (Math.floor(state.timeMs / 95) % 3) + 1; // run1..run3
  }

  const aspect = getGridSpriteAspect(didaImg, 2, 7, charRow, col);
  const drawH = DIDA_HEIGHT;
  const drawW = Math.round(drawH * aspect);
  const dx = Math.round(state.didaX - drawW / 2);
  const dy = Math.round(feetY - drawH);

  drawGridSprite(
    ctx,
    didaImg,
    2,
    7,
    charRow,
    col,
    dx,
    dy,
    drawW,
    drawH,
    state.didaFacing === -1,
  );
}

function drawStationTouchStrip(
  ctx: CanvasRenderingContext2D,
  groundY: number,
  logicalHeight: number,
  state: PalayanRenderState,
): void {
  if (state.phase !== 'playing') return;

  const stripY = Math.min(logicalHeight - 20, groundY + 18);
  const labels: Array<{ idx: StationIndex; x: number; label: string; alert: boolean }> = [
    {
      idx: 0,
      x: MANDUA_X,
      label: state.boars.some((b) => b.state !== 'fleeing') ? 'SHOO BOAR' : 'TERRACE',
      alert: state.boars.some((b) => b.state !== 'fleeing'),
    },
    {
      idx: 1,
      x: EAVES_X,
      label: state.rainActive && !state.bucketPlaced
        ? 'SET BUCKET'
        : state.bucketFill >= 50
          ? 'EMPTY'
          : 'EAVES',
      alert: (state.rainActive && !state.bucketPlaced) || state.bucketFill >= 70,
    },
    {
      idx: 2,
      x: LANTERN_X,
      label: state.lanternLight < 35 ? 'RELIGHT' : 'LANTERN',
      alert: state.lanternLight < 35,
    },
  ];

  ctx.save();
  ctx.font = 'bold 6px "Press Start 2P", monospace';
  ctx.textAlign = 'center';
  for (const item of labels) {
    const active = state.activeStation === item.idx;
    const w = 68;
    const x = Math.round(item.x - w / 2);
    ctx.fillStyle = item.alert
      ? 'rgba(158, 42, 43, 0.92)'
      : active
        ? 'rgba(39, 36, 32, 0.94)'
        : 'rgba(22, 21, 19, 0.86)';
    ctx.fillRect(x, stripY, w, 14);
    ctx.strokeStyle = item.alert
      ? '#F4B41A'
      : active
        ? 'rgba(239, 233, 222, 0.45)'
        : 'rgba(239, 233, 222, 0.14)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, stripY + 0.5, w - 1, 13);

    ctx.fillStyle = item.alert ? '#FFF6E5' : active ? '#EFE9DE' : '#ABA396';
    ctx.fillText(item.label, item.x, stripY + 10);
  }
  ctx.restore();
}

function drawTopHud(
  ctx: CanvasRenderingContext2D,
  palayanImg: HTMLImageElement | undefined,
  state: PalayanRenderState,
): void {
  // Compact dark slate/earth HUD bar across top
  ctx.fillStyle = 'rgba(18, 17, 15, 0.86)';
  ctx.fillRect(6, 6, LOGICAL_WIDTH - 12, 24);
  ctx.strokeStyle = 'rgba(239, 233, 222, 0.14)';
  ctx.lineWidth = 1;
  ctx.strokeRect(6.5, 6.5, LOGICAL_WIDTH - 13, 23);

  // Left: Season & Progress
  ctx.font = 'bold 7px "Press Start 2P", monospace';
  ctx.fillStyle = '#EFE9DE';
  ctx.fillText(`S${state.season} ${state.seasonGarhwali}`, 12, 16);

  ctx.fillStyle = '#272420';
  ctx.fillRect(12, 20, 82, 4);
  ctx.fillStyle = '#D9A438';
  ctx.fillRect(12, 20, Math.max(2, Math.round(82 * state.seasonProgress)), 4);

  // Right: 3 Station Bars (Mandua, Bucket, Lantern Hope)
  const drawStatBar = (
    x: number,
    label: string,
    pct: number,
    fillColor: string,
    warn: boolean,
  ) => {
    ctx.font = 'bold 6px "Press Start 2P", monospace';
    ctx.fillStyle = warn ? '#E5484D' : '#ABA396';
    ctx.fillText(label, x, 15);
    ctx.fillStyle = '#272420';
    ctx.fillRect(x, 19, 50, 5);
    ctx.fillStyle = fillColor;
    ctx.fillRect(x, 19, Math.max(0, Math.round((50 * pct) / 100)), 5);
  };

  drawStatBar(
    144,
    'MANDUA',
    state.cropHealth,
    state.cropHealth < 35 ? '#E5484D' : '#5EA85B',
    state.cropHealth < 35,
  );
  drawStatBar(
    208,
    state.rainActive ? 'RAIN' : 'EAVES',
    state.bucketFill,
    state.bucketFill >= 75 ? '#E5484D' : '#63B3ED',
    state.bucketFill >= 75,
  );

  // Lantern Warmth / Hope HUD Icon ((1,0)) + Bar
  if (palayanImg) {
    drawGridSprite(ctx, palayanImg, 2, 2, 1, 0, 272, 9, 14, 15);
  }
  drawStatBar(
    290,
    'HOPE',
    state.lanternLight,
    state.lanternLight < 32 ? '#E5484D' : '#F4B41A',
    state.lanternLight < 32,
  );

  // Suppress unused import lint if STATION_TARGETS kept for alignment reference
  void STATION_TARGETS;
}

function drawPhoneCallInterlude(
  ctx: CanvasRenderingContext2D,
  logicalHeight: number,
  state: PalayanRenderState,
): void {
  const card = state.interludeCard;
  if (!card) return;

  ctx.fillStyle = 'rgba(12, 11, 10, 0.72)';
  ctx.fillRect(0, 0, LOGICAL_WIDTH, logicalHeight);

  const w = 312;
  const h = 98;
  const x = Math.round((LOGICAL_WIDTH - w) / 2);
  const y = Math.round((logicalHeight - h) / 2);

  ctx.fillStyle = '#1D1B18';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(239, 233, 222, 0.85)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  ctx.strokeStyle = '#9E2A2B';
  ctx.lineWidth = 1;
  ctx.strokeRect(x - 2, y - 2, w + 4, h + 4);

  ctx.textAlign = 'center';
  ctx.font = 'bold 7px "Press Start 2P", monospace';
  ctx.fillStyle = '#D9A438';
  ctx.fillText(`CALL: ${card.caller.toUpperCase()}`, LOGICAL_WIDTH / 2, y + 20);

  ctx.font = '7px "Press Start 2P", monospace';
  ctx.fillStyle = '#EFE9DE';
  ctx.fillText(card.lineOne, LOGICAL_WIDTH / 2, y + 43);
  ctx.fillStyle = '#ABA396';
  ctx.fillText(card.lineTwo, LOGICAL_WIDTH / 2, y + 60);

  const pulse = Math.floor(state.timeMs / 440) % 2 === 0;
  ctx.font = 'bold 6px "Press Start 2P", monospace';
  ctx.fillStyle = pulse ? '#F4B41A' : '#857E73';
  ctx.fillText(card.nextHint, LOGICAL_WIDTH / 2, y + 83);
  ctx.textAlign = 'left';
}

function drawIdleBanner(
  ctx: CanvasRenderingContext2D,
  logicalHeight: number,
  timeMs: number,
): void {
  const pulse = Math.floor(timeMs / 420) % 2 === 0;
  const w = 286;
  const h = 64;
  const x = Math.round((LOGICAL_WIDTH - w) / 2);
  const y = Math.round(logicalHeight * 0.42);

  ctx.fillStyle = 'rgba(22, 21, 19, 0.88)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(239, 233, 222, 0.78)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);

  ctx.textAlign = 'center';
  ctx.font = 'bold 10px "Press Start 2P", monospace';
  ctx.fillStyle = '#EFE9DE';
  ctx.fillText('PALAYAN', LOGICAL_WIDTH / 2, y + 21);

  ctx.font = '6px "Press Start 2P", monospace';
  ctx.fillStyle = '#ABA396';
  ctx.fillText('GUARD MANDUA · CATCH LEAKS · KEEP LANTERN LIT', LOGICAL_WIDTH / 2, y + 36);

  ctx.font = 'bold 7px "Press Start 2P", monospace';
  ctx.fillStyle = pulse ? '#F4B41A' : '#EFE9DE';
  ctx.fillText('TAP OR SPACE TO BEGIN', LOGICAL_WIDTH / 2, y + 53);
  ctx.textAlign = 'left';
}
