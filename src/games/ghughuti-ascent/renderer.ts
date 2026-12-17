import { DIDA_THEME } from '../../shared/dida/theme';
import { type DidaAnimState, drawDida } from '../../shared/dida/sprite';
import { DIDA_PIXEL_SIZE, DIDA_WIDTH, LOGICAL_WIDTH } from './constants';
import type {
  AscentParticle,
  BiomeKind,
  CollectibleEntity,
  EagleEntity,
  FloatingText,
  PlatformEntity,
} from './types';

export interface AscentRenderState {
  timeMs: number;
  logicalHeight: number;
  altitudePx: number;
  altitudeMeters: number;
  didaX: number;
  didaY: number;
  didaFlipX: boolean;
  didaState: DidaAnimState;
  didaFlash: boolean;
  garlandActive: boolean;
  garlandRatio: number;
  platforms: PlatformEntity[];
  eagles: EagleEntity[];
  collectibles: CollectibleEntity[];
  particles: AscentParticle[];
  floatingTexts: FloatingText[];
  shakeX: number;
  shakeY: number;
  isIdlePrompt: boolean;
}

interface BiomePalette {
  kind: BiomeKind;
  label: string;
  skyTop: string;
  skyMid: string;
  skyLow: string;
  ridgeBack: string;
  ridgeFront: string;
  starAlpha: number;
}

function getBiomePalette(meters: number): BiomePalette {
  if (meters < 250) {
    return {
      kind: 'foothills',
      label: 'FOOTHILLS',
      skyTop: '#1E3A46',
      skyMid: '#365C6E',
      skyLow: '#8FB2BA',
      ridgeBack: '#264A42',
      ridgeFront: '#1A352E',
      starAlpha: 0,
    };
  }
  if (meters < 600) {
    return {
      kind: 'buransh',
      label: 'BURANSH RIDGE',
      skyTop: '#351B42',
      skyMid: '#853354',
      skyLow: '#E59659',
      ridgeBack: '#5C243C',
      ridgeFront: '#3C192B',
      starAlpha: 0.25,
    };
  }
  return {
    kind: 'shrine',
    label: 'SHRINE PEAKS',
    skyTop: '#0D1226',
    skyMid: '#1C254B',
    skyLow: '#3A4C78',
    ridgeBack: '#5B729E',
    ridgeFront: '#2E3D5E',
    starAlpha: 0.85,
  };
}

export function renderGhughutiAscent(
  ctx: CanvasRenderingContext2D,
  state: AscentRenderState,
): void {
  const { logicalHeight, altitudePx, altitudeMeters } = state;

  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, LOGICAL_WIDTH, logicalHeight);
  ctx.save();
  ctx.translate(Math.round(state.shakeX), Math.round(state.shakeY));
  const biome = getBiomePalette(altitudeMeters);

  // 1. Banded Altitude Sky
  const band1 = Math.round(logicalHeight * 0.36);
  const band2 = Math.round(logicalHeight * 0.72);
  ctx.fillStyle = biome.skyTop;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, band1);
  ctx.fillStyle = biome.skyMid;
  ctx.fillRect(0, band1, LOGICAL_WIDTH, band2 - band1);
  ctx.fillStyle = biome.skyLow;
  ctx.fillRect(0, band2, LOGICAL_WIDTH, logicalHeight - band2);

  // Twinkling stars in higher biomes
  if (biome.starAlpha > 0) {
    ctx.fillStyle = `rgba(255, 246, 229, ${biome.starAlpha})`;
    const starLimit = Math.round(logicalHeight * 0.72);
    for (let i = 0; i < 28; i++) {
      const sx = (i * 59 + 19) % LOGICAL_WIDTH;
      const sy = ((i * 43 + 13 + Math.floor(altitudePx * 0.04)) % starLimit);
      const twinkle = (Math.floor(state.timeMs / 460) + i) % 4 === 0 ? 2 : 1;
      ctx.fillRect(sx, sy, twinkle, twinkle);
    }
  }

  // 2. Parallax Biome Backdrop (Misty Canopies / Buransh Clouds / Snow Shrine Peaks)
  drawBiomeBackdrop(ctx, biome, altitudePx, logicalHeight);

  // 3. Platforms
  for (const plat of state.platforms) {
    drawPlatform(ctx, plat, state.timeMs);
  }

  // 4. Collectibles
  for (const item of state.collectibles) {
    if (!item.collected) {
      drawCollectible(ctx, item, state.timeMs);
    }
  }

  // 5. Swooping Mountain Eagles
  for (const eagle of state.eagles) {
    if (!eagle.stomped) {
      drawEagle(ctx, eagle, state.timeMs);
    }
  }

  // 6. Dida Mascot (with seamless horizontal wrap ghost when crossing edge)
  drawWrappedDida(ctx, state);

  // 7. Particles
  for (const p of state.particles) {
    ctx.fillStyle = p.color;
    ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
  }

  // 8. Floating Popups
  for (const ft of state.floatingTexts) {
    ctx.font = 'bold 8px "Press Start 2P", monospace';
    ctx.fillStyle = '#160F1D';
    ctx.fillText(ft.text, Math.round(ft.x) + 1, Math.round(ft.y) + 1);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
  }

  // 9. HUD Overlay Layer (drawn last after all world entities)
  if (state.garlandActive) {
    const barW = 84;
    ctx.fillStyle = 'rgba(22, 21, 19, 0.86)';
    ctx.fillRect(10, 8, barW + 10, 23);
    ctx.strokeStyle = '#F4B41A';
    ctx.lineWidth = 1;
    ctx.strokeRect(10.5, 8.5, barW + 9, 22);

    ctx.font = 'bold 7px "Press Start 2P", monospace';
    ctx.fillStyle = '#EFE9DE';
    ctx.fillText('GHUGHUTE', 15, 19);

    ctx.fillStyle = '#272420';
    ctx.fillRect(15, 22, barW, 5);
    ctx.fillStyle = '#F4B41A';
    ctx.fillRect(15, 22, Math.max(2, Math.round(barW * state.garlandRatio)), 5);
  }

  // Altitude Biome Tag
  ctx.font = 'bold 7px "Press Start 2P", monospace';
  ctx.fillStyle = 'rgba(22, 21, 19, 0.65)';
  ctx.fillRect(LOGICAL_WIDTH - 108, 8, 98, 15);
  ctx.fillStyle = '#EFE9DE';
  ctx.textAlign = 'right';
  ctx.fillText(biome.label, LOGICAL_WIDTH - 13, 19);
  ctx.textAlign = 'left';

  // 10. Idle Ready Prompt
  if (state.isIdlePrompt) {
    const pulse = Math.floor(state.timeMs / 420) % 2 === 0;
    const bannerY = Math.round(logicalHeight * 0.36);
    ctx.fillStyle = 'rgba(22, 21, 19, 0.84)';
    ctx.fillRect(46, bannerY, LOGICAL_WIDTH - 92, 54);
    ctx.strokeStyle = '#EFE9DE';
    ctx.lineWidth = 2;
    ctx.strokeRect(47, bannerY + 1, LOGICAL_WIDTH - 94, 52);

    ctx.textAlign = 'center';
    ctx.font = 'bold 10px "Press Start 2P", monospace';
    ctx.fillStyle = '#EFE9DE';
    ctx.fillText("GHUGHUTI'S ASCENT", LOGICAL_WIDTH / 2, bannerY + 21);

    ctx.font = '8px "Press Start 2P", monospace';
    ctx.fillStyle = pulse ? '#F4B41A' : '#EFE9DE';
    ctx.fillText('DRAG OR ARROWS TO CLIMB', LOGICAL_WIDTH / 2, bannerY + 41);
    ctx.textAlign = 'left';
  }

  ctx.restore();
}

function drawBiomeBackdrop(
  ctx: CanvasRenderingContext2D,
  biome: BiomePalette,
  altitudePx: number,
  logicalHeight: number,
): void {
  const parallaxY = Math.floor(altitudePx * 0.1) % 80;
  const horizonY = logicalHeight - 26;

  if (biome.kind === 'foothills') {
    // Misty valley bands drifting slowly
    ctx.fillStyle = 'rgba(239, 233, 222, 0.16)';
    for (let y = (parallaxY % 70) - 20; y < logicalHeight; y += 70) {
      ctx.fillRect(24, y, 110, 8);
      ctx.fillRect(218, y + 26, 134, 8);
    }

    // Distant Deodar pine canopy silhouette at bottom
    ctx.fillStyle = biome.ridgeFront;
    ctx.fillRect(0, horizonY, LOGICAL_WIDTH, 26);
    for (let x = 8; x < LOGICAL_WIDTH; x += 24) {
      ctx.fillStyle = biome.ridgeBack;
      ctx.fillRect(x + 4, horizonY - 14, 4, 6);
      ctx.fillRect(x + 2, horizonY - 8, 8, 8);
      ctx.fillRect(x, horizonY, 12, 8);
    }
  } else if (biome.kind === 'buransh') {
    // Golden pixel clouds
    ctx.fillStyle = 'rgba(244, 180, 26, 0.35)';
    for (let y = (parallaxY % 80) - 10; y < logicalHeight - 40; y += 80) {
      ctx.fillRect(36, y, 54, 7);
      ctx.fillRect(46, y - 6, 30, 6);
      ctx.fillRect(256, y + 32, 60, 7);
      ctx.fillRect(268, y + 26, 32, 6);
    }

    // Rhododendron ridge with crimson buransh blossoms
    ctx.fillStyle = biome.ridgeFront;
    ctx.fillRect(0, horizonY, LOGICAL_WIDTH, 26);
    for (let x = 12; x < LOGICAL_WIDTH; x += 32) {
      ctx.fillStyle = biome.ridgeBack;
      ctx.fillRect(x, horizonY - 10, 22, 10);
      ctx.fillStyle = '#E0243C';
      ctx.fillRect(x + 4, horizonY - 7, 4, 4);
      ctx.fillRect(x + 14, horizonY - 5, 4, 4);
    }
  } else {
    // Snow-capped Shrine Peaks & Himalayan Temple Spire silhouettes
    const baseY = logicalHeight;
    const peaks = [
      { cx: 74, peakY: logicalHeight - 96, halfW: 68 },
      { cx: 204, peakY: logicalHeight - 114, halfW: 80 },
      { cx: 326, peakY: logicalHeight - 88, halfW: 64 },
    ];
    for (const pk of peaks) {
      for (let y = pk.peakY; y < baseY; y += 4) {
        const progress = (y - pk.peakY) / (baseY - pk.peakY);
        const w = Math.max(4, Math.floor(progress * pk.halfW));
        ctx.fillStyle = progress < 0.45 ? '#F4F8FF' : biome.ridgeBack;
        ctx.fillRect(pk.cx - w, y, w, 4);
        ctx.fillStyle = progress < 0.38 ? '#BDD0E8' : biome.ridgeFront;
        ctx.fillRect(pk.cx, y, w, 4);
      }
    }

    // Distant stone temple shikhara spire with saffron flag
    const tx = 196;
    const ty = logicalHeight - 42;
    ctx.fillStyle = '#1D1B18';
    ctx.fillRect(tx, ty + 14, 16, 28);
    ctx.fillRect(tx + 3, ty + 6, 10, 8);
    ctx.fillRect(tx + 6, ty, 4, 6);
    ctx.fillStyle = '#F4B41A';
    ctx.fillRect(tx + 7, ty - 5, 2, 5);
    ctx.fillStyle = '#E0243C';
    ctx.fillRect(tx + 9, ty - 5, 5, 3);
  }
}

function drawPlatform(
  ctx: CanvasRenderingContext2D,
  plat: PlatformEntity,
  timeMs: number,
): void {
  const x = Math.round(plat.x);
  const y = Math.round(plat.y);
  const w = Math.round(plat.width);
  const h = plat.height;

  switch (plat.kind) {
    case 'stone': {
      // Carved stone chaukhat step with Aipan dot trim
      ctx.fillStyle = '#160F1D';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#6B768A';
      ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
      ctx.fillStyle = '#97A3B8';
      ctx.fillRect(x + 2, y + 1, w - 4, 3);
      ctx.fillStyle = '#9E2A2B';
      ctx.fillRect(x + 4, y + 5, 4, 2);
      ctx.fillRect(x + w - 8, y + 5, 4, 2);
      ctx.fillStyle = '#EFE9DE';
      ctx.fillRect(x + Math.floor(w / 2) - 2, y + 5, 4, 2);
      break;
    }

    case 'moving': {
      // Carved deodar wood plank with brass end caps
      ctx.fillStyle = '#160F1D';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = DIDA_THEME.deodarWood;
      ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
      ctx.fillStyle = '#B87B48';
      ctx.fillRect(x + 2, y + 1, w - 4, 3);
      ctx.fillStyle = '#F4B41A';
      ctx.fillRect(x + 2, y + 2, 4, h - 4);
      ctx.fillRect(x + w - 6, y + 2, 4, h - 4);
      break;
    }

    case 'crumble': {
      // Dry deodar branch (splits visually when broken)
      const split = plat.broken ? 4 : 0;
      ctx.fillStyle = '#160F1D';
      ctx.fillRect(x - split, y, Math.floor(w / 2) - 1, h - 1);
      ctx.fillRect(x + Math.floor(w / 2) + 1 + split, y, Math.floor(w / 2) - 1, h - 1);
      ctx.fillStyle = '#6E4022';
      ctx.fillRect(x + 1 - split, y + 1, Math.floor(w / 2) - 3, h - 3);
      ctx.fillRect(x + Math.floor(w / 2) + 2 + split, y + 1, Math.floor(w / 2) - 3, h - 3);
      // Dry pine twigs
      ctx.fillStyle = '#8C6D46';
      ctx.fillRect(x + 6 - split, y - 2, 4, 2);
      ctx.fillRect(x + w - 12 + split, y + h - 1, 5, 2);
      break;
    }

    case 'spring': {
      // Prayer flag line with fluttering colorful pennants
      const dip = plat.springTimer > 0 ? 3 : 0;
      // Timber end pegs
      ctx.fillStyle = '#160F1D';
      ctx.fillRect(x, y - 2, 4, h + 2);
      ctx.fillRect(x + w - 4, y - 2, 4, h + 2);
      ctx.fillStyle = DIDA_THEME.deodarWood;
      ctx.fillRect(x + 1, y - 1, 2, h);
      ctx.fillRect(x + w - 3, y - 1, 2, h);
      // Cord
      ctx.fillStyle = '#EFE9DE';
      ctx.fillRect(x + 4, y + 1 + dip, w - 8, 2);

      const colors = ['#E0243C', '#F4B41A', '#FFF6E5', '#3A86B8', '#4C8C4A'];
      for (let i = 0; i < 5; i++) {
        const fx = x + 6 + i * Math.floor((w - 14) / 5);
        const flutter = Math.floor((timeMs + i * 75) / 160) % 2;
        ctx.fillStyle = colors[i % colors.length];
        ctx.fillRect(fx, y + 3 + dip + flutter, 7, 5);
      }
      break;
    }
  }
}

function drawCollectible(
  ctx: CanvasRenderingContext2D,
  item: CollectibleEntity,
  timeMs: number,
): void {
  const bob = Math.round(Math.sin(timeMs * 0.006 + item.bobPhase) * 2);
  const x = Math.round(item.x);
  const y = Math.round(item.y + bob);

  if (item.kind === 'kafal') {
    const s = item.size;
    ctx.fillStyle = '#72B043';
    ctx.fillRect(x + 4, y - 2, 4, 2);
    ctx.fillStyle = '#160F1D';
    ctx.fillRect(x + 1, y, s - 2, s);
    ctx.fillRect(x, y + 1, s, s - 2);
    ctx.fillStyle = DIDA_THEME.kafalRed;
    ctx.fillRect(x + 2, y + 1, s - 4, s - 2);
    ctx.fillRect(x + 1, y + 2, s - 2, s - 4);
    ctx.fillStyle = DIDA_THEME.kafalHighlight;
    ctx.fillRect(x + 3, y + 3, 2, 2);
  } else {
    // Ghughute Garland (Makar Sankranti golden-brown sweet rings on crimson cord)
    ctx.fillStyle = 'rgba(244, 180, 26, 0.25)';
    ctx.fillRect(x - 2, y - 2, 20, 20);
    // Crimson festive thread loop
    ctx.fillStyle = '#E0243C';
    ctx.fillRect(x + 5, y, 6, 3);
    ctx.fillRect(x + 2, y + 3, 12, 10);
    // Sweet Ghughute rings
    ctx.fillStyle = '#160F1D';
    ctx.fillRect(x + 1, y + 4, 6, 6);
    ctx.fillRect(x + 9, y + 4, 6, 6);
    ctx.fillRect(x + 5, y + 9, 6, 6);
    ctx.fillStyle = '#D88C28';
    ctx.fillRect(x + 2, y + 5, 4, 4);
    ctx.fillRect(x + 10, y + 5, 4, 4);
    ctx.fillRect(x + 6, y + 10, 4, 4);
    ctx.fillStyle = '#F4B41A';
    ctx.fillRect(x + 3, y + 6, 2, 2);
    ctx.fillRect(x + 11, y + 6, 2, 2);
    ctx.fillRect(x + 7, y + 11, 2, 2);
  }
}

function drawEagle(
  ctx: CanvasRenderingContext2D,
  eagle: EagleEntity,
  timeMs: number,
): void {
  const x = Math.round(eagle.x);
  const y = Math.round(eagle.y);
  const flap = Math.floor((timeMs + eagle.wingPhase * 120) / 140) % 2 === 0;
  const facingRight = eagle.vx >= 0;

  // Wings
  ctx.fillStyle = '#160F1D';
  ctx.fillRect(x + 3, y + (flap ? 0 : 7), 18, 6);
  ctx.fillStyle = '#8A5626';
  ctx.fillRect(x + 5, y + (flap ? 1 : 8), 14, 4);

  // Body
  ctx.fillStyle = '#160F1D';
  ctx.fillRect(x + 4, y + 4, 16, 7);
  ctx.fillStyle = '#5B3D28';
  ctx.fillRect(x + 5, y + 5, 14, 5);

  // Head, eye & hooked beak
  const headX = facingRight ? x + 17 : x + 2;
  const beakX = facingRight ? x + 22 : x - 2;
  ctx.fillStyle = '#EFE9DE';
  ctx.fillRect(headX, y + 4, 5, 5);
  ctx.fillStyle = '#160F1D';
  ctx.fillRect(facingRight ? headX + 2 : headX + 1, y + 5, 2, 2);
  ctx.fillStyle = '#F4B41A';
  ctx.fillRect(beakX, y + 6, 4, 3);
}

function drawWrappedDida(
  ctx: CanvasRenderingContext2D,
  state: AscentRenderState,
): void {
  const drawAt = (drawX: number) => {
    if (state.garlandActive) {
      const flicker = Math.floor(state.timeMs / 70) % 2;
      ctx.fillStyle = 'rgba(244, 180, 26, 0.35)';
      ctx.fillRect(Math.round(drawX - 2), Math.round(state.didaY - 2), 36, 44);
      ctx.fillStyle = '#E0243C';
      ctx.fillRect(Math.round(drawX + 10), Math.round(state.didaY + 38), 12, 5 + flicker * 3);
      ctx.fillStyle = '#F4B41A';
      ctx.fillRect(Math.round(drawX + 12), Math.round(state.didaY + 38), 8, 3 + flicker * 2);
    }

    drawDida(ctx, {
      x: drawX,
      y: state.didaY,
      pixelSize: DIDA_PIXEL_SIZE,
      state: state.didaState,
      timeMs: state.timeMs,
      flipX: state.didaFlipX,
      flashWhite: state.didaFlash,
    });
  };

  drawAt(state.didaX);
  if (state.didaX < 0) {
    drawAt(state.didaX + LOGICAL_WIDTH);
  } else if (state.didaX + DIDA_WIDTH > LOGICAL_WIDTH) {
    drawAt(state.didaX - LOGICAL_WIDTH);
  }
}
