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
  drawAtlasSprite,
  getAtlasSpriteAspect,
} from '../../shared/spriteAtlas';
import {
  DIDA_HEIGHT,
  LOGICAL_WIDTH,
  ROOF_MAX_X,
  ROOF_MIN_X,
} from './constants';
import type { CrowHazard, NetworkRenderState } from './types';

const SRC_NETWORK = ASSET_KEYS.spritesNetwork;
const SRC_DIDA_NETWORK = ASSET_KEYS.spritesDidaNetwork;
const SRC_DADI_NETWORK = ASSET_KEYS.spritesDadiNetwork;
const SRC_DIDA_DADI = ASSET_KEYS.spritesDidaDadi;
const SRC_HOUSES = ASSET_KEYS.spritesHouses;
const SRC_BG_DAY = ASSET_KEYS.bgDayTrail;
const SRC_BG_DUSK = ASSET_KEYS.bgDuskTrail;
const SRC_TRAIL_PLATFORMS = ASSET_KEYS.spritesTrailPlatforms;

// Cache a cleaned copy of sprites-network.webp with the bottom-right corner mark cleared
let cachedCleanNetworkSheet: HTMLCanvasElement | null = null;
let cachedCleanNetworkSource: HTMLImageElement | null = null;

function getCleanNetworkSheet(
  img: HTMLImageElement | undefined,
): HTMLCanvasElement | HTMLImageElement | undefined {
  if (!img || !img.complete || img.naturalWidth <= 0) return img;
  if (cachedCleanNetworkSource === img && cachedCleanNetworkSheet) {
    return cachedCleanNetworkSheet;
  }
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const octx = c.getContext('2d');
  if (!octx) return img;
  octx.drawImage(img, 0, 0);
  // Erase tiny corner watermark in bottom-right of cell [1,1] (clothesline cell)
  const markW = Math.round(img.naturalWidth * 0.085);
  const markH = Math.round(img.naturalHeight * 0.085);
  octx.clearRect(img.naturalWidth - markW, img.naturalHeight - markH, markW, markH);
  cachedCleanNetworkSource = img;
  cachedCleanNetworkSheet = c;
  return c;
}

// Cache basket-trimmed Dida/Dadi cells so rooftop characters read light & uncluttered
const basketTrimmedCache = new Map<string, HTMLCanvasElement>();
let cachedDidaSource: HTMLImageElement | null = null;

function getRooftopCharacterCell(
  img: HTMLImageElement,
  row: number,
  col: number,
): HTMLCanvasElement | null {
  if (cachedDidaSource !== img) {
    basketTrimmedCache.clear();
    cachedDidaSource = img;
  }
  const key = `${row},${col}`;
  const cached = basketTrimmedCache.get(key);
  if (cached) return cached;

  const w = img.naturalWidth;
  const h = img.naturalHeight;
  if (w <= 0 || h <= 0) return null;
  const cellW = Math.floor(w / 7);
  const cellH = Math.floor(h / 2);

  const off = document.createElement('canvas');
  off.width = cellW;
  off.height = cellH;
  const octx = off.getContext('2d');
  if (!octx) return null;
  octx.drawImage(img, col * cellW, row * cellH, cellW, cellH, 0, 0, cellW, cellH);

  // Find tight content bounds inside this cell
  const imgData = octx.getImageData(0, 0, cellW, cellH);
  const data = imgData.data;
  let minX = cellW;
  let maxX = 0;
  let minY = cellH;
  let maxY = 0;
  for (let y = 0; y < cellH; y++) {
    for (let x = 0; x < cellW; x++) {
      if (data[(y * cellW + x) * 4 + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX > minX && maxY > minY) {
    const bw = maxX - minX;
    const bh = maxY - minY;
    // Gently remove the protruding red-kafal harvest basket behind the shoulder
    // (strictly on the back side y: 24%..64%, x: 0%..25%, stopping before dark vest/head)
    const yStart = Math.floor(minY + bh * 0.24);
    const yEnd = Math.floor(minY + bh * 0.65);
    const xLimit = Math.floor(minX + bw * 0.26);

    for (let y = yStart; y <= yEnd; y++) {
      let stripped = 0;
      for (let x = minX; x <= xLimit; x++) {
        const i4 = (y * cellW + x) * 4;
        const a = data[i4 + 3];
        if (a <= 15) continue;
        const r = data[i4];
        const g = data[i4 + 1];
        const b = data[i4 + 2];
        // Bright red kafal berries or woven light tan bamboo protruding off back
        const isCrimsonBerry = r > 120 && r > g * 1.45 && r > b * 1.35;
        const isWovenBamboo = r > 130 && g > 85 && b < 95 && r - b > 45;
        const isBasketEdgeOutline = stripped > 0 && r < 65 && g < 55 && b < 50 && x < minX + bw * 0.22;
        if (isCrimsonBerry || isWovenBamboo || isBasketEdgeOutline) {
          data[i4 + 3] = 0;
          stripped++;
        } else if (x > minX + bw * 0.14 && r < 70 && g < 70 && b < 70) {
          // Stop cleanly at dark outline of character vest/shoulder
          break;
        }
      }
    }
    octx.putImageData(imgData, 0, 0);

    // Re-crop tightly around the cleaned character sprite
    let tMinX = cellW;
    let tMaxX = 0;
    let tMinY = cellH;
    let tMaxY = 0;
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        if (data[(y * cellW + x) * 4 + 3] > 20) {
          if (x < tMinX) tMinX = x;
          if (x > tMaxX) tMaxX = x;
          if (y < tMinY) tMinY = y;
          if (y > tMaxY) tMaxY = y;
        }
      }
    }
    if (tMaxX > tMinX && tMaxY > tMinY) {
      const tight = document.createElement('canvas');
      tight.width = tMaxX - tMinX + 2;
      tight.height = tMaxY - tMinY + 2;
      const tctx = tight.getContext('2d');
      if (tctx) {
        tctx.drawImage(
          off,
          tMinX,
          tMinY,
          tight.width,
          tight.height,
          0,
          0,
          tight.width,
          tight.height,
        );
        basketTrimmedCache.set(key, tight);
        return tight;
      }
    }
  }

  basketTrimmedCache.set(key, off);
  return off;
}

const DUSK_STARS: ReadonlyArray<{ x: number; y: number; s: number; p: number }> = [
  { x: 24, y: 34, s: 1, p: 0.4 },
  { x: 68, y: 42, s: 1, p: 1.7 },
  { x: 112, y: 32, s: 2, p: 0.9 },
  { x: 186, y: 36, s: 1, p: 2.3 },
  { x: 248, y: 30, s: 1, p: 1.1 },
  { x: 294, y: 44, s: 2, p: 2.8 },
  { x: 332, y: 34, s: 1, p: 0.2 },
  { x: 364, y: 48, s: 1, p: 1.9 },
];

export function renderNetwork(
  ctx: CanvasRenderingContext2D,
  state: NetworkRenderState,
): void {
  const { logicalHeight, roofY, courtyardY } = state;

  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, LOGICAL_WIDTH, logicalHeight);
  ctx.save();
  ctx.translate(Math.round(state.shakeX), Math.round(state.shakeY));

  const bgDay = getAsset(SRC_BG_DAY);
  const bgDusk = getAsset(SRC_BG_DUSK);
  const housesImg = getAsset(SRC_HOUSES);
  const trailImg = getAsset(SRC_TRAIL_PLATFORMS);
  const rawNetworkImg = getAsset(SRC_NETWORK);
  const networkSheet = getCleanNetworkSheet(rawNetworkImg);
  const didaImg = getAsset(SRC_DIDA_DADI);

  const progressDusk = Math.min(
    1,
    0.6 + (state.downloadPct / 100) * 0.26 + (1 - state.batteryPct / 100) * 0.14,
  );

  // 1. Late-afternoon dusk Himalayan mountain backdrop
  drawSkyAndMountains(ctx, bgDay, bgDusk, courtyardY, progressDusk, state.timeMs);

  // 2. Drifting clouds + subtle moving cloud shadow during signal relocation
  if (!drawParallaxCloudsLayer(ctx, state.sceneryClouds, courtyardY)) {
    drawFallbackClouds(ctx, state.sceneryClouds, courtyardY);
  }
  if (state.cloudShadowAlpha > 0.01) {
    ctx.fillStyle = `rgba(18, 22, 38, ${(state.cloudShadowAlpha * 0.36).toFixed(2)})`;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, courtyardY);
  }

  // 3. Stone Courtyard Floor matching Palayan's puista retaining wall
  drawCourtyard(ctx, trailImg, courtyardY, logicalHeight);

  // 4. Chimney smoke puffs drifting with the mountain wind
  for (const puff of state.smokePuffs) {
    ctx.fillStyle = `rgba(222, 212, 200, ${(puff.alpha * (puff.life / puff.maxLife)).toFixed(2)})`;
    ctx.fillRect(
      Math.round(puff.x - puff.size / 2),
      Math.round(puff.y - puff.size / 2),
      Math.round(puff.size),
      Math.round(puff.size),
    );
  }

  // 5. Two-story Chamoli stone kothi + wide puista rooftop terrace
  drawChamoliKothiAndTerrace(
    ctx,
    housesImg,
    trailImg,
    rawNetworkImg,
    networkSheet,
    roofY,
    courtyardY,
    state.windStrength,
    state.timeMs,
  );

  // 6. Faint diegetic shimmer hint ONLY when arm is raised inside/near bubble
  if (state.signalHintGlow > 0.05 && state.phase === 'playing') {
    const pulse = 0.8 + Math.sin(state.timeMs * 0.008) * 0.2;
    const rad = Math.round(18 + state.signalHintGlow * 18);
    const grad = ctx.createRadialGradient(
      state.signalBubbleX,
      state.signalBubbleY,
      2,
      state.signalBubbleX,
      state.signalBubbleY,
      rad,
    );
    grad.addColorStop(
      0,
      `rgba(104, 224, 134, ${(0.2 * state.signalHintGlow * pulse).toFixed(3)})`,
    );
    grad.addColorStop(1, 'rgba(104, 224, 134, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(state.signalBubbleX, state.signalBubbleY, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // 7. Wind streaks showing live gust direction
  drawWindStreaks(ctx, state);

  // 8. Rear terrace wooden parapet railing (behind Dida/Dadi)
  drawBackRailing(ctx, roofY);

  // 9. Dida / Dadi Character (lighter rooftop sprite + unmistakable raised phone)
  drawRooftopCharacter(ctx, didaImg, rawNetworkImg, state);

  // 10. Foreground corner railing lip on far right
  drawFrontCornerRailing(ctx, roofY);

  // 11. Expanding concentric green signal rings radiating from raised phone
  for (const ring of state.signalRings) {
    ctx.save();
    ctx.strokeStyle = ring.color;
    ctx.globalAlpha = Math.max(0, ring.alpha);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(Math.round(ring.x), Math.round(ring.y), Math.round(ring.radius), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 12. Swooping Mountain Crows (Kawwa) [1, 0] + edge warnings
  for (const crow of state.crows) {
    drawCrowHazard(ctx, rawNetworkImg, crow, state.timeMs);
  }

  // 13. Particles (feathers, green sparks, dust)
  for (const p of state.particles) {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife));
    ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
  }
  ctx.globalAlpha = 1;

  ctx.restore();
}

function drawSkyAndMountains(
  ctx: CanvasRenderingContext2D,
  bgDay: HTMLImageElement | undefined,
  bgDusk: HTMLImageElement | undefined,
  courtyardY: number,
  duskFactor: number,
  timeMs: number,
): void {
  const grad = ctx.createLinearGradient(0, 0, 0, courtyardY);
  grad.addColorStop(0, '#4E5B80');
  grad.addColorStop(0.38, '#8E7D9A');
  grad.addColorStop(0.7, '#D89E7A');
  grad.addColorStop(1, '#EBB880');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, courtyardY + 4);

  if (bgDay) {
    drawParallaxBackdropLayer(
      ctx,
      bgDay,
      true,
      14,
      courtyardY,
      LOGICAL_WIDTH,
      '#69B1E1',
    );
  }

  if (bgDusk) {
    ctx.save();
    ctx.globalAlpha = Math.max(0.55, Math.min(1, duskFactor));
    drawParallaxBackdropLayer(
      ctx,
      bgDusk,
      true,
      14,
      courtyardY,
      LOGICAL_WIDTH,
      '#3B3E67',
    );
    ctx.restore();
  }

  const glow = ctx.createRadialGradient(320, 114, 8, 320, 114, 130);
  glow.addColorStop(0, 'rgba(255, 198, 122, 0.34)');
  glow.addColorStop(0.5, 'rgba(232, 136, 92, 0.14)');
  glow.addColorStop(1, 'rgba(232, 136, 92, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, courtyardY);

  for (const star of DUSK_STARS) {
    const twinkle = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(timeMs * 0.002 + star.p));
    ctx.fillStyle = `rgba(255, 244, 214, ${twinkle.toFixed(2)})`;
    ctx.fillRect(star.x, star.y, star.s, star.s);
  }
}

function drawFallbackClouds(
  ctx: CanvasRenderingContext2D,
  clouds: readonly ActiveCloud[],
  groundY: number,
): void {
  ctx.fillStyle = 'rgba(244, 210, 182, 0.52)';
  for (const c of clouds) {
    const cx = Math.round(c.x);
    const cy = Math.round(groundY * c.yRatio);
    ctx.fillRect(cx, cy, 30, 5);
    ctx.fillRect(cx + 6, cy - 4, 18, 4);
  }
}

function drawPuistaWallPattern(
  ctx: CanvasRenderingContext2D,
  trailImg: HTMLImageElement | undefined,
  x: number,
  y: number,
  w: number,
  h: number,
  warmTint = 0,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  if (trailImg && trailImg.complete && trailImg.naturalWidth > 0) {
    // Tile Palayan's authentic dry-stone puista retaining wall (row 2, col 0)
    const tileW = 74;
    const tileH = 54;
    for (let tx = x; tx < x + w; tx += tileW) {
      for (let ty = y - 8; ty < y + h; ty += tileH - 12) {
        drawGridSprite(ctx, trailImg, 3, 5, 2, 0, tx, ty, tileW + 1, tileH);
      }
    }
  } else {
    // Rough varied village stone fallback matching Palayan palette
    ctx.fillStyle = '#4B3E33';
    ctx.fillRect(x, y, w, h);
    const stoneColors = ['#7D6F60', '#695C4E', '#8A7B6A', '#5D5246', '#726557'];
    for (let ry = y; ry < y + h; ry += 7) {
      const rowIdx = Math.floor((ry - y) / 7);
      let sx = x - (rowIdx % 2 === 0 ? 0 : 7);
      let colIdx = 0;
      while (sx < x + w) {
        const hash = (rowIdx * 13 + colIdx * 29) & 7;
        const sw = 10 + (hash % 4) * 3;
        ctx.fillStyle = stoneColors[(rowIdx + colIdx + hash) % stoneColors.length];
        ctx.fillRect(sx + 1, ry + 1, sw - 2, 5);
        ctx.fillStyle = 'rgba(255, 236, 204, 0.16)';
        ctx.fillRect(sx + 1, ry + 1, sw - 2, 1);
        sx += sw;
        colIdx++;
      }
    }
  }

  if (warmTint > 0) {
    ctx.fillStyle = `rgba(34, 24, 18, ${warmTint.toFixed(2)})`;
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();
}

function drawCourtyard(
  ctx: CanvasRenderingContext2D,
  trailImg: HTMLImageElement | undefined,
  courtyardY: number,
  logicalHeight: number,
): void {
  const h = logicalHeight - courtyardY;

  // Base earthen courtyard & Palayan puista retaining wall stones
  drawPuistaWallPattern(ctx, trailImg, 0, courtyardY, LOGICAL_WIDTH, h + 4, 0.22);

  // Subtle warm stone top flagstone ledge right beneath house & terrace
  ctx.fillStyle = '#332920';
  ctx.fillRect(0, courtyardY - 2, LOGICAL_WIDTH, 3);
  ctx.fillStyle = '#8F806E';
  for (let x = 0; x < LOGICAL_WIDTH; x += 18) {
    ctx.fillRect(x + 1, courtyardY - 2, 16, 2);
  }

  // Low perimeter stone garden walls framing left & right edges
  drawPuistaWallPattern(ctx, trailImg, 0, courtyardY - 12, 22, 12, 0.12);
  drawPuistaWallPattern(ctx, trailImg, 360, courtyardY - 12, 24, 12, 0.12);
  ctx.fillStyle = '#8B7B69';
  ctx.fillRect(0, courtyardY - 13, 22, 2);
  ctx.fillRect(360, courtyardY - 13, 24, 2);
}

function drawChamoliKothiAndTerrace(
  ctx: CanvasRenderingContext2D,
  housesImg: HTMLImageElement | undefined,
  trailImg: HTMLImageElement | undefined,
  rawNetworkImg: HTMLImageElement | undefined,
  networkSheet: HTMLCanvasElement | HTMLImageElement | undefined,
  roofY: number,
  courtyardY: number,
  windStrength: number,
  timeMs: number,
): void {
  const tx0 = ROOF_MIN_X - 8; // 130
  const tx1 = ROOF_MAX_X + 10; // 362
  const terraceW = tx1 - tx0;
  const wallH = courtyardY - roofY;

  // --- RIGHT WING: Rough Puista Stone Rooftop Terrace Facade ---
  drawContactShadow(ctx, tx0 + terraceW / 2, courtyardY + 1, terraceW * 0.5, 4, 0.3);

  // Authentic Palayan-style rough stone wall texture beneath the rooftop deck!
  drawPuistaWallPattern(ctx, trailImg, tx0, roofY + 5, terraceW, wallH - 5, 0.18);

  // Add subtle hand-cut stone corner quoins & masonry variation for richness
  for (let row = 0; row < 6; row++) {
    const sy = roofY + 7 + row * 7;
    if (sy >= courtyardY - 2) break;
    ctx.fillStyle = row % 2 === 0 ? '#8E7D6A' : '#736455';
    ctx.fillRect(tx1 - 9, sy, 8, 5);
    ctx.fillStyle = 'rgba(255,244,224,0.16)';
    ctx.fillRect(tx1 - 9, sy, 8, 1);
  }

  // Timber lintel beam beneath rooftop stone slab
  ctx.fillStyle = '#3B2618';
  ctx.fillRect(tx0 - 1, roofY + 4, terraceW + 2, 4);
  ctx.fillStyle = '#6E492D';
  ctx.fillRect(tx0, roofY + 4, terraceW, 1.5);

  // Flat flagstone rooftop deck ledge (what Dida/Dadi walks on)
  ctx.fillStyle = '#2E2620';
  ctx.fillRect(tx0 - 2, roofY, terraceW + 4, 5);
  ctx.fillStyle = '#918372';
  ctx.fillRect(tx0 - 1, roofY - 1, terraceW + 2, 5);
  ctx.fillStyle = '#B5A694';
  for (let x = tx0; x < tx1; x += 14) {
    ctx.fillRect(x + 1, roofY - 1, 11, 2);
  }

  // Ground-floor dark doorway & wooden frame under the terrace
  const doorX = 204;
  const doorY = courtyardY - 34;
  ctx.fillStyle = '#3D2516';
  ctx.fillRect(doorX - 3, doorY - 3, 28, 37);
  ctx.fillStyle = '#1B1410';
  ctx.fillRect(doorX, doorY, 22, 34);
  ctx.fillStyle = '#4B301E';
  ctx.fillRect(doorX + 1, doorY + 1, 7, 32);

  // Ground-floor carved wooden window with warm evening lamp glow inside
  const winX = 290;
  const winY = courtyardY - 31;
  ctx.fillStyle = '#3D2516';
  ctx.fillRect(winX - 2, winY - 2, 22, 22);
  const lampPulse = 0.72 + 0.14 * Math.sin(timeMs * 0.006);
  ctx.fillStyle = `rgba(242, 168, 56, ${lampPulse.toFixed(2)})`;
  ctx.fillRect(winX + 1, winY + 1, 16, 16);
  ctx.fillStyle = '#3E2616';
  ctx.fillRect(winX + 8, winY, 2, 18);
  ctx.fillRect(winX, winY + 8, 18, 2);

  // Small arched stone wall niches flanking the doorway
  for (const nx of [182, 246]) {
    ctx.fillStyle = '#241B15';
    ctx.fillRect(nx, roofY + 23, 7, 9);
    ctx.fillStyle = '#524438';
    ctx.fillRect(nx + 1, roofY + 22, 5, 2);
  }

  // Small wooden barrel on the right courtyard corner
  ctx.fillStyle = '#352012';
  ctx.fillRect(330, courtyardY - 14, 12, 14);
  ctx.fillStyle = '#734C2C';
  ctx.fillRect(331, courtyardY - 13, 10, 12);
  ctx.fillStyle = '#26211D';
  ctx.fillRect(330, courtyardY - 10, 12, 2);
  ctx.fillRect(330, courtyardY - 4, 12, 2);

  // --- LEFT WING: Two-Story Chamoli Homestead (shared/sprites-houses.webp [0, 0]) ---
  const houseH = 108;
  const houseAspect = housesImg ? getGridSpriteAspect(housesImg, 3, 2, 0, 0) : 1.32;
  const houseW = Math.round(houseH * houseAspect);
  const houseX = 14;
  const houseY = courtyardY - houseH + 7;

  drawContactShadow(ctx, houseX + houseW / 2, courtyardY + 1, houseW * 0.46, 4, 0.3);

  // --- Rooftop Prop [0, 0]: Grounded Satellite Dish & Sintex Water Tank ---
  // Tucked back/right onto a flat masonry ridge plinth so it never floats on the sloped front slate!
  if (rawNetworkImg && rawNetworkImg.complete && rawNetworkImg.naturalWidth > 0) {
    const tankH = 38;
    const tankAspect = getGridSpriteAspect(rawNetworkImg, 2, 2, 0, 0);
    const tankW = Math.round(tankH * tankAspect);
    const tankX = houseX + Math.round(houseW * 0.36);
    const ridgeBaseY = houseY + Math.round(houseH * 0.19);
    const tankY = ridgeBaseY - tankH + 6;

    // Flat masonry plinth slab anchoring the tank & dish solidly onto the upper ridge
    ctx.fillStyle = '#3D352E';
    ctx.fillRect(tankX + 3, ridgeBaseY - 1, tankW - 6, 8);
    ctx.fillStyle = '#7E7265';
    ctx.fillRect(tankX + 2, ridgeBaseY - 2, tankW - 4, 3);
    ctx.fillStyle = '#9E9080';
    ctx.fillRect(tankX + 3, ridgeBaseY - 2, tankW - 6, 1);

    drawGridSprite(ctx, rawNetworkImg, 2, 2, 0, 0, tankX, tankY, tankW, tankH);
  }

  // Stone chimney rising cleanly from the upper-right gable edge behind the house
  const chimX = houseX + houseW - 28;
  const chimY = houseY + 4;
  ctx.fillStyle = '#4A4138';
  ctx.fillRect(chimX, chimY, 13, 28);
  ctx.fillStyle = '#7E7265';
  ctx.fillRect(chimX + 1, chimY + 1, 11, 26);
  ctx.fillStyle = '#38302A';
  ctx.fillRect(chimX - 2, chimY - 2, 17, 4);

  if (housesImg) {
    drawGridSprite(ctx, housesImg, 3, 2, 0, 0, houseX, houseY, houseW, houseH);
  } else {
    ctx.fillStyle = '#6B5E52';
    ctx.fillRect(houseX + 8, houseY + 26, houseW - 16, houseH - 30);
    ctx.fillStyle = '#4B525E';
    ctx.fillRect(houseX, houseY + 8, houseW, 20);
  }

  // Warm interior dusk glow in left house windows
  const leftGlow = 0.45 + 0.1 * Math.sin(timeMs * 0.005 + 1.2);
  ctx.fillStyle = `rgba(246, 178, 64, ${leftGlow.toFixed(2)})`;
  ctx.fillRect(houseX + 32, courtyardY - 30, 8, 9);
  ctx.fillRect(houseX + 82, courtyardY - 30, 8, 9);
  ctx.fillRect(houseX + 58, courtyardY - 60, 8, 11);

  // --- Wooden Ladder leaning from Courtyard up to Rooftop Terrace ---
  const ladBotX = 148;
  const ladTopX = 160;
  const ladBotY = courtyardY + 2;
  const ladTopY = roofY - 1;
  ctx.strokeStyle = '#332013';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(ladBotX, ladBotY);
  ctx.lineTo(ladTopX, ladTopY);
  ctx.moveTo(ladBotX + 12, ladBotY);
  ctx.lineTo(ladTopX + 12, ladTopY);
  ctx.stroke();

  ctx.strokeStyle = '#8C5B32';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ladBotX, ladBotY);
  ctx.lineTo(ladTopX, ladTopY);
  ctx.moveTo(ladBotX + 12, ladBotY);
  ctx.lineTo(ladTopX + 12, ladTopY);
  ctx.stroke();

  for (let i = 1; i <= 6; i++) {
    const t = i / 7;
    const rx = Math.round(ladBotX + (ladTopX - ladBotX) * t);
    const ry = Math.round(ladBotY + (ladTopY - ladBotY) * t);
    ctx.fillStyle = '#332013';
    ctx.fillRect(rx - 1, ry - 1, 14, 3);
    ctx.fillStyle = '#B07642';
    ctx.fillRect(rx, ry, 12, 1.5);
  }

  // Small terracotta/steel water matka pot near ladder exit on terrace
  ctx.fillStyle = '#2B221C';
  ctx.fillRect(140, roofY - 10, 10, 10);
  ctx.fillStyle = '#5D707F';
  ctx.fillRect(141, roofY - 9, 8, 8);
  ctx.fillStyle = '#7E93A3';
  ctx.fillRect(142, roofY - 9, 3, 5);

  // --- Rooftop Prop [1, 1]: Windswept Clothesline shifted FAR RIGHT (clear of Dida spawn!) ---
  drawAnimatedClothesline(ctx, networkSheet, roofY, windStrength, timeMs);
}

function drawAnimatedClothesline(
  ctx: CanvasRenderingContext2D,
  networkSheet: HTMLCanvasElement | HTMLImageElement | undefined,
  roofY: number,
  windStrength: number,
  timeMs: number,
): void {
  const lineH = 54;
  // Shifted well to the right of spawn (Dida spawns at x=166) so the clothesline frames the right half cleanly
  const lineX = 248;
  const lineY = roofY - lineH + 4;

  if (networkSheet) {
    const w = networkSheet instanceof HTMLImageElement ? networkSheet.naturalWidth : networkSheet.width;
    const h = networkSheet instanceof HTMLImageElement ? networkSheet.naturalHeight : networkSheet.height;
    if (w > 0 && h > 0) {
      const sx = Math.floor(w / 2);
      const sy = Math.floor(h / 2);
      const sw = w - sx;
      const sh = h - sy;
      const lineW = Math.round(lineH * (sw / sh) * 1.15);

      // Clear horizontal wind-sway animation so players read wind direction instantly
      const gustWave = Math.sin(timeMs * 0.009) * 0.065 * (0.45 + Math.abs(windStrength));
      const skewX = windStrength * 0.14 + gustWave;

      ctx.save();
      ctx.translate(lineX + lineW / 2, roofY + 2);
      ctx.transform(1, 0, skewX, 1, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(networkSheet, sx, sy, sw, sh, -lineW / 2, lineY - (roofY + 2), lineW, lineH);
      ctx.restore();
      return;
    }
  }

  // Fallback clothesline
  ctx.fillStyle = '#5E3B20';
  ctx.fillRect(lineX, roofY - 28, 3, 28);
  ctx.fillRect(lineX + 74, roofY - 28, 3, 28);
  ctx.strokeStyle = '#C6B091';
  ctx.beginPath();
  ctx.moveTo(lineX + 1, roofY - 24);
  ctx.quadraticCurveTo(lineX + 37, roofY - 20, lineX + 75, roofY - 24);
  ctx.stroke();
}

function drawWindStreaks(ctx: CanvasRenderingContext2D, state: NetworkRenderState): void {
  const dir = state.windStrength >= 0 ? 1 : -1;
  ctx.save();
  for (const ws of state.windStreaks) {
    ctx.strokeStyle = `rgba(255, 240, 218, ${ws.alpha.toFixed(2)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(Math.round(ws.x), Math.round(ws.y));
    ctx.lineTo(Math.round(ws.x + ws.len * dir), Math.round(ws.y + 1));
    ctx.stroke();
  }
  ctx.restore();
}

function drawBackRailing(ctx: CanvasRenderingContext2D, roofY: number): void {
  const x0 = ROOF_MIN_X - 4;
  const x1 = ROOF_MAX_X + 6;
  const railH = 14;
  const topY = roofY - railH;

  ctx.fillStyle = '#3B2516';
  ctx.fillRect(x0, topY, x1 - x0, 2);
  ctx.fillStyle = '#754C2C';
  ctx.fillRect(x0, topY, x1 - x0, 1);

  for (let x = x0; x <= x1; x += 6) {
    const isPost = (x - x0) % 36 === 0 || x >= x1 - 4;
    ctx.fillStyle = isPost ? '#4A2F1C' : '#5E3D24';
    ctx.fillRect(x, topY + 2, isPost ? 3 : 2, railH - 2);
    if (isPost) {
      ctx.fillStyle = '#8C5B32';
      ctx.fillRect(x, topY + 2, 1, railH - 2);
    }
  }
}

function drawFrontCornerRailing(ctx: CanvasRenderingContext2D, roofY: number): void {
  const x0 = 286;
  const x1 = ROOF_MAX_X + 6;
  const railH = 13;
  const topY = roofY - railH + 2;

  ctx.fillStyle = '#332013';
  ctx.fillRect(x0, topY, x1 - x0, 3);
  ctx.fillStyle = '#8A5A32';
  ctx.fillRect(x0, topY, x1 - x0, 1.5);

  for (let x = x0; x <= x1; x += 7) {
    const isPost = x === x0 || x >= x1 - 4 || x === 321;
    ctx.fillStyle = '#3B2516';
    ctx.fillRect(x, topY + 3, isPost ? 3 : 2, railH - 2);
    ctx.fillStyle = '#734A2A';
    ctx.fillRect(x, topY + 3, 1, railH - 2);
  }
}

function drawRooftopCharacter(
  ctx: CanvasRenderingContext2D,
  didaImg: HTMLImageElement | undefined,
  rawNetworkImg: HTMLImageElement | undefined,
  state: NetworkRenderState,
): void {
  const feetY = state.roofY + 1;
  drawContactShadow(ctx, state.didaX, feetY, 10, 2.5, 0.36);

  const fumbled = state.fumbleTimer > 0;
  const flipX = state.didaFacing === -1;
  const dedicatedSheetId = state.character === 'dadi' ? 'dadi_network' : 'dida_network';
  const dedicatedImg = getAsset(
    state.character === 'dadi' ? SRC_DADI_NETWORK : SRC_DIDA_NETWORK,
  );
  const usingDedicated = Boolean(
    dedicatedImg && dedicatedImg.complete && dedicatedImg.naturalWidth > 0,
  );

  // --- Preferred path: dedicated 2x2 character sheets with anchorY: 1.0 ---
  if (usingDedicated) {
    const pose: 'idle' | 'walk' | 'reach' | 'fumble' = fumbled
      ? 'fumble'
      : state.armRaised
        ? 'reach'
        : state.didaMoving
          ? 'walk'
          : 'idle';

    // Give the tiptoe reach pose taller frame height so head/body stay the exact same size
    const drawH = pose === 'reach' ? Math.round(DIDA_HEIGHT * 1.22) : DIDA_HEIGHT;
    const aspect = getAtlasSpriteAspect(dedicatedSheetId, pose);
    const drawW = Math.round(drawH * aspect);
    const dx = Math.round(state.didaX - drawW / 2);

    // Subtle concentric green signal rings radiating from the raised green phone in the reach sprite
    if (pose === 'reach') {
      const bars = state.signalBars;
      const locked = bars >= 2;
      const phoneCx = Math.round(state.didaX + state.didaFacing * (drawW * 0.36));
      const phoneCy = Math.round(feetY - drawH + 6);
      const pulse = (state.timeMs * 0.0022) % 1;
      const ringCount = bars >= 3 ? 3 : 2;
      const ringColor = bars >= 2 ? '#4CC38A' : '#6FD4A4';
      const maxRingSpread = bars >= 3 ? 26 : bars === 2 ? 20 : 15;
      for (let r = 0; r < ringCount; r++) {
        const t = (pulse + r / ringCount) % 1;
        const rad = Math.round(6 + t * maxRingSpread);
        ctx.save();
        ctx.strokeStyle = ringColor;
        ctx.globalAlpha = (1 - t) * (bars >= 3 ? 0.85 : bars === 2 ? 0.7 : bars === 1 ? 0.45 : 0.3);
        ctx.lineWidth = locked ? 1.5 : 1;
        ctx.beginPath();
        ctx.arc(phoneCx, phoneCy, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    drawAtlasSprite(ctx, dedicatedSheetId, pose, dx, feetY, drawW, drawH, {
      flipX,
      applyAnchorY: true,
    });
    return;
  }

  // --- Safe fallback while dedicated sheets are unavailable/loading ---
  if (!didaImg) {
    ctx.fillStyle = '#EFE9DE';
    ctx.fillRect(Math.round(state.didaX - 7), feetY - DIDA_HEIGHT, 14, DIDA_HEIGHT);
  } else {
    const row = state.character === 'dadi' ? 1 : 0;
    let col = 0; // idle
    if (fumbled) {
      col = 5;
    } else if (state.didaMoving) {
      col = (Math.floor(state.timeMs / 95) % 3) + 1;
    }

    const wobbleX = fumbled ? Math.round(Math.sin(state.timeMs * 0.045) * 2) : 0;
    const cleaned = getRooftopCharacterCell(didaImg, row, col);

    if (cleaned) {
      const aspect = cleaned.width / Math.max(1, cleaned.height);
      const drawH = DIDA_HEIGHT;
      const drawW = Math.round(drawH * aspect);
      const dx = Math.round(state.didaX - drawW / 2 + wobbleX);
      const dy = Math.round(feetY - drawH);

      ctx.imageSmoothingEnabled = false;
      if (!flipX) {
        ctx.drawImage(cleaned, dx, dy, drawW, drawH);
      } else {
        ctx.save();
        ctx.translate(dx + drawW, dy);
        ctx.scale(-1, 1);
        ctx.drawImage(cleaned, 0, 0, drawW, drawH);
        ctx.restore();
      }
    } else {
      const aspect = getGridSpriteAspect(didaImg, 2, 7, row, col);
      const drawH = DIDA_HEIGHT;
      const drawW = Math.round(drawH * aspect);
      drawGridSprite(
        ctx,
        didaImg,
        2,
        7,
        row,
        col,
        Math.round(state.didaX - drawW / 2 + wobbleX),
        Math.round(feetY - drawH),
        drawW,
        drawH,
        flipX,
      );
    }
  }

  // --- Clean Floating Glowing Smartphone + Pulsing Green Signal Rings (no procedural arm!) ---
  if (state.armRaised && !fumbled) {
    const dir = state.didaFacing;
    const bob = Math.sin(state.timeMs * 0.0065) * 2;
    const phoneCx = Math.round(state.didaX + dir * 11);
    const phoneCy = Math.round(feetY - DIDA_HEIGHT - 14 + bob);
    const bars = state.signalBars;
    const locked = bars >= 2;
    const pulse = (state.timeMs * 0.0022) % 1;

    // Pulsing green concentric signal rings radiating outward from the floating phone
    const ringCount = bars >= 3 ? 3 : 2;
    const ringColor = bars >= 2 ? '#4CC38A' : '#6FD4A4';
    const maxRingSpread = bars >= 3 ? 26 : bars === 2 ? 20 : 15;
    for (let r = 0; r < ringCount; r++) {
      const t = (pulse + r / ringCount) % 1;
      const rad = Math.round(6 + t * maxRingSpread);
      ctx.save();
      ctx.strokeStyle = ringColor;
      ctx.globalAlpha = (1 - t) * (bars >= 3 ? 0.85 : bars === 2 ? 0.7 : bars === 1 ? 0.45 : 0.3);
      ctx.lineWidth = locked ? 1.5 : 1;
      ctx.beginPath();
      ctx.arc(phoneCx, phoneCy, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Floating smartphone icon with clean brightness progression (0 -> 1 -> 2 -> 3)
    if (rawNetworkImg && rawNetworkImg.complete && rawNetworkImg.naturalWidth > 0 && locked) {
      const size = bars >= 3 ? 22 : 20;
      const half = Math.round(size / 2);
      drawGridSprite(
        ctx,
        rawNetworkImg,
        2,
        2,
        0,
        1,
        phoneCx - half,
        phoneCy - half,
        size,
        size,
      );
    } else {
      // Crisp floating pixel smartphone for 0-1 bars with clean screen progression
      const screenFill = bars === 1 ? '#9CE2B5' : '#5E748A';
      const shineFill = bars === 1 ? '#E8FAF0' : '#9CB0C4';
      ctx.fillStyle = '#12110F';
      ctx.fillRect(phoneCx - 5, phoneCy - 7, 10, 14);
      ctx.fillStyle = '#272420';
      ctx.fillRect(phoneCx - 4, phoneCy - 6, 8, 12);
      ctx.fillStyle = screenFill;
      ctx.fillRect(phoneCx - 3, phoneCy - 5, 6, 9);
      ctx.fillStyle = shineFill;
      ctx.fillRect(phoneCx - 2, phoneCy - 4, 2, 3);
      ctx.fillStyle = '#857E73';
      ctx.fillRect(phoneCx - 1, phoneCy + 4, 2, 1);
    }
  } else if (fumbled) {
    // Tossed / fumbling phone spinning above startled head
    const spin = state.timeMs * 0.018;
    const fx = Math.round(state.didaX + Math.sin(spin) * 11);
    const fy = Math.round(feetY - DIDA_HEIGHT - 8 - Math.abs(Math.cos(spin)) * 6);
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(spin);
    ctx.fillStyle = '#141820';
    ctx.fillRect(-3, -5, 6, 10);
    ctx.fillStyle = '#E5484D';
    ctx.fillRect(-2, -4, 4, 8);
    ctx.restore();
  }
}

function drawCrowHazard(
  ctx: CanvasRenderingContext2D,
  rawNetworkImg: HTMLImageElement | undefined,
  crow: CrowHazard,
  timeMs: number,
): void {
  if (crow.phase === 'warning') {
    const flash = Math.floor(timeMs / 110) % 2 === 0;
    const wx = crow.dir === 1 ? 14 : LOGICAL_WIDTH - 14;
    const wy = Math.round(Math.max(38, Math.min(130, crow.startY)));
    ctx.save();
    ctx.fillStyle = flash ? '#D93B3B' : '#2E2022';
    ctx.fillRect(wx - 9, wy - 9, 18, 18);
    ctx.strokeStyle = '#F6D365';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(wx - 9, wy - 9, 18, 18);
    ctx.font = 'bold 9px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFF7E6';
    ctx.fillText('!', wx, wy + 4);
    ctx.restore();
    return;
  }

  const flapBob = Math.round(Math.sin(timeMs * 0.028 + crow.id) * 3);
  const h = 28;
  const flipX = crow.dir === 1;

  if (rawNetworkImg && rawNetworkImg.complete && rawNetworkImg.naturalWidth > 0) {
    const aspect = getGridSpriteAspect(rawNetworkImg, 2, 2, 1, 0);
    const w = Math.round(h * aspect);
    drawGridSprite(
      ctx,
      rawNetworkImg,
      2,
      2,
      1,
      0,
      Math.round(crow.x - w / 2),
      Math.round(crow.y - h / 2 + flapBob),
      w,
      h,
      flipX,
    );
  } else {
    ctx.fillStyle = '#1E212B';
    ctx.fillRect(Math.round(crow.x - 10), Math.round(crow.y - 5 + flapBob), 20, 10);
  }
}
