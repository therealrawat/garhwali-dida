import { type DidaAnimState, drawDida } from '../../shared/dida/sprite';
import { DIDA_THEME } from '../../shared/dida/theme';
import {
  drawGridSprite,
  getGridSpriteAspect,
  runnerAssets,
} from '../../shared/runnerAssets';
import {
  type ActiveCloud,
  type ActiveSceneryProp,
  drawContactShadow,
  drawParallaxBackdropLayer,
  drawParallaxCloudsLayer,
  drawParallaxPropsLayer,
  drawRunnerCharacter,
} from '../../shared/runnerScenery';
import type { RunnerCharacter } from '../../shared/types';
import {
  CHASE_GAP_MAX,
  DIDA_HEIGHT,
  DIDA_PIXEL_SIZE,
  DIDA_WIDTH,
  LOGICAL_WIDTH,
} from './constants';
import {
  drawPredatorChase,
  drawTakedownSequence,
  PREDATOR_META,
} from './predators';
import { drawTerrainGround, TERRAIN_CONFIGS } from './terrains';
import type {
  CollectibleItem,
  FloatingText,
  InteractiveObstacle,
  PixelParticle,
  PredatorType,
  TerrainType,
} from './types';

export interface BhagDidaRenderState {
  timeMs: number;
  logicalHeight: number;
  groundY: number;
  scrollDistancePx: number;
  distanceMeters: number;
  terrain: TerrainType;
  predator: PredatorType;
  chaseGap: number;
  didaX: number;
  didaY: number;
  didaState: DidaAnimState;
  didaFlash: boolean;
  character: RunnerCharacter;
  scratchFlash: boolean;
  chaiActive: boolean;
  chaiRatio: number;
  takedownActive: boolean;
  takedownProgress: number;
  obstacles: InteractiveObstacle[];
  collectibles: CollectibleItem[];
  sceneryClouds: ActiveCloud[];
  sceneryProps: ActiveSceneryProp[];
  particles: PixelParticle[];
  floatingTexts: FloatingText[];
  shakeX: number;
  shakeY: number;
  isIdlePrompt: boolean;
}

export function renderBhagDida(
  ctx: CanvasRenderingContext2D,
  state: BhagDidaRenderState,
): void {
  const { logicalHeight, groundY } = state;

  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, LOGICAL_WIDTH, logicalHeight);
  ctx.save();
  ctx.translate(Math.round(state.shakeX), Math.round(state.shakeY));

  // 1. Layer 1 (Back 0.10x): Wide dusk/misty trail backdrop (with procedural fallback)
  const terrainTint: Record<TerrainType, string | undefined> = {
    khet: undefined,
    snow: 'rgba(191, 217, 242, 0.16)',
    water: 'rgba(124, 198, 254, 0.10)',
    bush: 'rgba(45, 29, 59, 0.14)',
  };

  const drewBackdrop = drawParallaxBackdropLayer(
    ctx,
    runnerAssets.bgDuskTrail,
    runnerAssets.bgDuskLoaded,
    state.scrollDistancePx,
    groundY,
    LOGICAL_WIDTH,
    '#3B3E67',
    terrainTint[state.terrain],
  );

  if (!drewBackdrop) {
    drawSky(ctx, state.terrain, groundY, state.timeMs);
    drawHimalayanPeaks(ctx, state.scrollDistancePx * 0.08, groundY, logicalHeight);
  }

  // 2. Layer 2 (0.15x-0.25x): Sky clouds
  if (!drawParallaxCloudsLayer(ctx, state.sceneryClouds, groundY)) {
    drawClouds(ctx, state.scrollDistancePx * 0.14, groundY);
  }

  // 3. Layer 3 (0.45x-0.70x): Midground modular scenery props
  if (!drawParallaxPropsLayer(ctx, state.sceneryProps, groundY)) {
    drawPineRidge(ctx, state.scrollDistancePx * 0.26, groundY, state.terrain);
  }

  // Atmospheric dusk haze to separate background & scenery from 1.0x foreground
  ctx.fillStyle = 'rgba(26, 22, 46, 0.24)';
  ctx.fillRect(0, 0, LOGICAL_WIDTH, groundY);

  // 4. Terrain Ground Layer (Khet / Snow / Gadhera Water / Hisalu Bush)
  drawTerrainGround(
    ctx,
    state.terrain,
    state.scrollDistancePx,
    groundY,
    logicalHeight,
    state.timeMs,
  );

  // 4. Interactive Obstacles
  for (const obs of state.obstacles) {
    if (!obs.smashedByPredator) {
      drawObstacle(ctx, obs, state.timeMs);
    }
  }

  // 5. Collectibles
  for (const item of state.collectibles) {
    if (!item.collected) {
      drawCollectible(ctx, item, state.timeMs);
    }
  }

  // 6. Predator & Dida (live chase OR 1.2s takedown sequence)
  if (state.takedownActive) {
    if (state.predator === 'masad' && state.takedownProgress < 0.72) {
      const chillPulse = Math.floor(state.timeMs / 85) % 2 === 0;
      const fade = Math.max(0, 1 - state.takedownProgress / 0.72);
      ctx.fillStyle = chillPulse
        ? `rgba(24, 38, 74, ${(0.52 * fade).toFixed(2)})`
        : `rgba(106, 159, 181, ${(0.34 * fade).toFixed(2)})`;
      ctx.fillRect(0, 0, LOGICAL_WIDTH, logicalHeight);
    }

    drawTakedownSequence(
      ctx,
      state.predator,
      state.takedownProgress,
      state.didaX,
      state.didaY,
      groundY,
      state.timeMs,
      state.character,
    );
  } else {
    const predatorX = state.didaX - state.chaseGap - 34;
    if (predatorX > -42) {
      drawPredatorChase(
        ctx,
        state.predator,
        predatorX,
        groundY,
        state.timeMs,
        state.chaseGap,
      );
    }

    if (state.chaiActive) {
      const pulse = Math.floor(state.timeMs / 90) % 2;
      ctx.fillStyle = 'rgba(244, 180, 26, 0.28)';
      ctx.fillRect(
        Math.round(state.didaX - 3 - pulse),
        Math.round(state.didaY - 2),
        38 + pulse * 2,
        44,
      );
    }

    const drewRunner = drawRunnerCharacter(ctx, {
      character: state.character,
      x: state.didaX,
      y: state.didaY,
      boxWidth: DIDA_WIDTH,
      boxHeight: DIDA_HEIGHT,
      groundY,
      state: state.didaState,
      timeMs: state.timeMs,
      flashWhite: state.didaFlash,
    });
    if (!drewRunner) {
      drawDida(ctx, {
        x: state.didaX,
        y: state.didaY,
        pixelSize: DIDA_PIXEL_SIZE,
        state: state.didaState,
        timeMs: state.timeMs,
        flashWhite: state.didaFlash,
      });
    }

    if (state.scratchFlash) {
      ctx.fillStyle = 'rgba(158, 42, 43, 0.45)';
      ctx.fillRect(Math.round(state.didaX), Math.round(state.didaY + 6), 30, 28);
    }
  }

  // 7. Particles (terrain puffs, wood chips, water splashes, crimson takedown splatter)
  for (const p of state.particles) {
    ctx.fillStyle = p.color;
    ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
  }

  // 8. Proximity Red Edge Vignette when predator is dangerously close
  if (!state.takedownActive && state.chaseGap < 44) {
    const pulse = Math.floor(state.timeMs / 180) % 2 === 0;
    if (pulse) {
      ctx.fillStyle = 'rgba(158, 42, 43, 0.24)';
      ctx.fillRect(0, 0, 8, logicalHeight);
    }
  }

  // 9. Floating Popups
  for (const ft of state.floatingTexts) {
    ctx.font = 'bold 8px "Press Start 2P", monospace';
    ctx.fillStyle = '#160F1D';
    ctx.fillText(ft.text, Math.round(ft.x) + 1, Math.round(ft.y) + 1);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
  }

  // 10. Top HUD Overlay (drawn last)
  drawTopHud(ctx, state);

  // 11. Idle Prompt
  if (state.isIdlePrompt) {
    const pulse = Math.floor(state.timeMs / 420) % 2 === 0;
    const bannerY = Math.round(groundY * 0.42);
    ctx.fillStyle = 'rgba(22, 21, 19, 0.85)';
    ctx.fillRect(54, bannerY, LOGICAL_WIDTH - 108, 54);
    ctx.strokeStyle = '#9E2A2B';
    ctx.lineWidth = 2;
    ctx.strokeRect(55, bannerY + 1, LOGICAL_WIDTH - 110, 52);

    ctx.textAlign = 'center';
    ctx.font = 'bold 10px "Press Start 2P", monospace';
    ctx.fillStyle = '#EFE9DE';
    ctx.fillText('BHAG DIDA', LOGICAL_WIDTH / 2, bannerY + 21);

    ctx.font = '8px "Press Start 2P", monospace';
    ctx.fillStyle = pulse ? '#F4B41A' : '#EFE9DE';
    ctx.fillText('TAP OR SPACE TO OUTRUN', LOGICAL_WIDTH / 2, bannerY + 41);
    ctx.textAlign = 'left';
  }

  ctx.restore();
}

function drawSky(
  ctx: CanvasRenderingContext2D,
  terrain: TerrainType,
  groundY: number,
  timeMs: number,
): void {
  const palettes: Record<TerrainType, { top: string; mid: string; low: string; sun: string }> = {
    khet: { top: '#23385E', mid: '#486C9E', low: '#EAB47C', sun: '#FFE082' },
    snow: { top: '#1A3459', mid: '#3E6B9E', low: '#BFD9F2', sun: '#FFF6E5' },
    water: { top: '#1D425E', mid: '#38758E', low: '#9CD2DA', sun: '#FFF3B0' },
    bush: { top: '#2D1D3B', mid: '#6B2F48', low: '#D47F57', sun: '#FF9F43' },
  };
  const pal = palettes[terrain];
  const topEnd = Math.max(48, Math.round(groundY * 0.38));
  const midEnd = Math.max(topEnd + 36, Math.round(groundY * 0.68));

  ctx.fillStyle = pal.top;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, topEnd);
  ctx.fillStyle = pal.mid;
  ctx.fillRect(0, topEnd, LOGICAL_WIDTH, midEnd - topEnd);
  ctx.fillStyle = pal.low;
  ctx.fillRect(0, midEnd, LOGICAL_WIDTH, groundY - midEnd);

  // Subtle stars in high bush/dusk sky
  if (terrain === 'bush') {
    ctx.fillStyle = 'rgba(255, 246, 229, 0.45)';
    for (let i = 0; i < 16; i++) {
      const sx = (i * 53 + 17) % LOGICAL_WIDTH;
      const sy = (i * 31 + 11) % topEnd;
      const twinkle = (Math.floor(timeMs / 450) + i) % 4 === 0 ? 2 : 1;
      ctx.fillRect(sx, sy, twinkle, twinkle);
    }
  }

  const sunY = Math.round(groundY * 0.16);
  ctx.fillStyle = pal.sun;
  ctx.fillRect(306, sunY, 22, 22);
}

function drawHimalayanPeaks(
  ctx: CanvasRenderingContext2D,
  offset: number,
  groundY: number,
  logicalHeight: number,
): void {
  const tileW = 192;
  const shift = Math.floor(offset) % tileW;
  const baseY = groundY - 34;
  const extraSky = Math.max(0, logicalHeight - 240);

  for (let start = -shift; start < LOGICAL_WIDTH + tileW; start += tileW) {
    const peaks = [
      { cx: start + 48, peakY: baseY - 86 - Math.round(extraSky * 0.42), halfW: 66 + Math.round(extraSky * 0.14) },
      { cx: start + 136, peakY: baseY - 102 - Math.round(extraSky * 0.52), halfW: 78 + Math.round(extraSky * 0.16) },
    ];
    for (const pk of peaks) {
      for (let y = pk.peakY; y < baseY; y += 3) {
        const progress = (y - pk.peakY) / (baseY - pk.peakY);
        const w = Math.max(4, Math.floor(progress * pk.halfW));
        ctx.fillStyle = progress < 0.42 ? DIDA_THEME.himalayaSnow : '#6E85AD';
        ctx.fillRect(pk.cx - w, y, w, 3);
        ctx.fillStyle = progress < 0.36 ? DIDA_THEME.himalayaShade : '#4A5F85';
        ctx.fillRect(pk.cx, y, w, 3);
      }
    }
  }
}

function drawClouds(
  ctx: CanvasRenderingContext2D,
  offset: number,
  groundY: number,
): void {
  const tileW = 240;
  const shift = Math.floor(offset) % tileW;
  const c1Y = Math.round(groundY * 0.18);
  const c2Y = Math.round(groundY * 0.28);
  ctx.fillStyle = 'rgba(255, 246, 229, 0.68)';

  for (let start = -shift; start < LOGICAL_WIDTH + tileW; start += tileW) {
    ctx.fillRect(start + 24, c1Y, 32, 5);
    ctx.fillRect(start + 30, c1Y - 5, 18, 5);
    ctx.fillRect(start + 138, c2Y, 26, 5);
    ctx.fillRect(start + 144, c2Y - 4, 14, 4);
  }
}

function drawPineRidge(
  ctx: CanvasRenderingContext2D,
  offset: number,
  groundY: number,
  terrain: TerrainType,
): void {
  const tileW = 128;
  const shift = Math.floor(offset) % tileW;
  const ridgeY = groundY - 26;

  ctx.fillStyle = terrain === 'snow' ? '#2B4854' : DIDA_THEME.pineDark;
  ctx.fillRect(0, ridgeY, LOGICAL_WIDTH, 26);

  for (let start = -shift; start < LOGICAL_WIDTH + tileW; start += tileW) {
    const treeXs = [10, 32, 56, 82, 108];
    for (let i = 0; i < treeXs.length; i++) {
      const tx = start + treeXs[i];
      const th = i % 2 === 0 ? 20 : 15;
      const topY = ridgeY - th;
      ctx.fillStyle = terrain === 'snow' ? '#365866' : DIDA_THEME.pineMid;
      ctx.fillRect(tx + 4, topY, 2, 4);
      ctx.fillRect(tx + 2, topY + 4, 6, 5);
      ctx.fillRect(tx, topY + 9, 10, 11);
      if (terrain === 'snow') {
        ctx.fillStyle = '#F4F8FF';
        ctx.fillRect(tx + 3, topY + 2, 4, 2);
      }
    }
  }
}

function drawObstacle(
  ctx: CanvasRenderingContext2D,
  obs: InteractiveObstacle,
  timeMs: number,
): void {
  const x = Math.round(obs.x);
  const y = Math.round(obs.y);
  const obsImg = runnerAssets.spritesObstacles;

  if (runnerAssets.obstaclesLoaded && obsImg) {
    let row = 1;
    let col = 0;
    let drawH = 20;

    switch (obs.kind) {
      case 'twig':
        row = 1;
        col = 0;
        drawH = 18;
        break;
      case 'spring-bough':
        // Alternate mossy vault boulder (0,3) and trail signpost (1,3)
        row = obs.id % 2 === 0 ? 0 : 1;
        col = 3;
        drawH = row === 0 ? 22 : 24;
        break;
      case 'rolling-stone':
        row = 1;
        col = 1;
        drawH = 22;
        break;
      case 'stepping-stone':
        row = 1;
        col = 2;
        drawH = 16;
        break;
      case 'thick-bush':
        row = 0;
        col = 2;
        drawH = 24;
        break;
    }

    const aspect = getGridSpriteAspect(obsImg, 2, 4, row, col);
    const drawW = Math.max(obs.width, Math.round(drawH * aspect));
    const dx = Math.round(obs.x + obs.width / 2 - drawW / 2);
    const groundOverlap = obs.kind === 'stepping-stone' ? 1 : 3;
    const dy = Math.round(obs.y + obs.height - drawH + groundOverlap);

    if (obs.kind !== 'stepping-stone') {
      drawContactShadow(
        ctx,
        obs.x + obs.width / 2,
        obs.y + obs.height + 2,
        drawW * 0.45,
        3,
        0.35,
      );
    }

    if (obs.kind === 'rolling-stone') {
      ctx.save();
      ctx.translate(dx + Math.round(drawW / 2), dy + Math.round(drawH / 2));
      ctx.rotate(-(timeMs * 0.008 + obs.rotationPhase));
      drawGridSprite(
        ctx,
        obsImg,
        2,
        4,
        row,
        col,
        -Math.round(drawW / 2),
        -Math.round(drawH / 2),
        drawW,
        drawH,
      );
      ctx.restore();
    } else {
      drawGridSprite(ctx, obsImg, 2, 4, row, col, dx, dy, drawW, drawH);
    }
    return;
  }

  switch (obs.kind) {
    case 'twig': {
      // Breakable dry twigs / small scrub
      ctx.fillStyle = '#160F1D';
      ctx.fillRect(x + 2, y + 3, obs.width - 4, obs.height - 3);
      ctx.fillStyle = '#7A4928';
      ctx.fillRect(x + 3, y + 5, obs.width - 6, obs.height - 6);
      ctx.fillStyle = '#A8693B';
      ctx.fillRect(x + 4, y + 2, 3, 5);
      ctx.fillRect(x + 12, y + 1, 3, 6);
      ctx.fillStyle = '#8C6D46';
      ctx.fillRect(x + 7, y + 4, 4, 3);
      break;
    }

    case 'spring-bough': {
      // Springy pine bough / low boulder vault pad
      ctx.fillStyle = '#160F1D';
      ctx.fillRect(x + 2, y + 2, obs.width - 4, obs.height - 2);
      ctx.fillStyle = '#6A7385';
      ctx.fillRect(x + 3, y + 5, obs.width - 6, obs.height - 6);
      ctx.fillStyle = '#4C8C4A';
      ctx.fillRect(x + 2, y + 2, obs.width - 4, 4);
      // Upward bounce chevron highlight
      const pulse = Math.floor(timeMs / 240) % 2;
      ctx.fillStyle = pulse ? '#F4B41A' : '#72B043';
      ctx.fillRect(x + Math.floor(obs.width / 2) - 2, y - 2, 4, 2);
      break;
    }

    case 'rolling-stone': {
      // Rotating boulder dropping from slope
      const spin = Math.floor(timeMs / 90) % 2;
      ctx.fillStyle = '#160F1D';
      ctx.fillRect(x + 2, y, obs.width - 4, obs.height);
      ctx.fillRect(x, y + 2, obs.width, obs.height - 4);
      ctx.fillStyle = '#7E889B';
      ctx.fillRect(x + 2, y + 2, obs.width - 4, obs.height - 4);
      ctx.fillStyle = '#A4B0C4';
      ctx.fillRect(x + (spin ? 3 : 8), y + 3, 6, 4);
      break;
    }

    case 'stepping-stone': {
      // Dry stone pad inside Gadhera water
      ctx.fillStyle = '#160F1D';
      ctx.fillRect(x, y, obs.width, obs.height);
      ctx.fillStyle = '#8F99AD';
      ctx.fillRect(x + 1, y + 1, obs.width - 2, obs.height - 2);
      ctx.fillStyle = '#D6DFEB';
      ctx.fillRect(x + 2, y + 1, obs.width - 4, 2);
      break;
    }

    case 'thick-bush': {
      // Dense thorny Hisalu / Kilmora thicket
      ctx.fillStyle = '#160F1D';
      ctx.fillRect(x + 2, y + 2, obs.width - 4, obs.height - 2);
      ctx.fillRect(x, y + 6, obs.width, obs.height - 6);
      ctx.fillStyle = '#1E4631';
      ctx.fillRect(x + 2, y + 4, obs.width - 4, obs.height - 5);
      ctx.fillStyle = '#2E6B47';
      ctx.fillRect(x + 4, y + 5, obs.width - 8, 7);
      // Crimson hisalu berries & sharp yellow thorns
      ctx.fillStyle = '#F4B41A';
      ctx.fillRect(x + 5, y, 2, 4);
      ctx.fillRect(x + 14, y - 1, 2, 5);
      ctx.fillRect(x + 23, y + 1, 2, 4);
      ctx.fillStyle = '#E0243C';
      ctx.fillRect(x + 8, y + 8, 3, 3);
      ctx.fillRect(x + 19, y + 9, 3, 3);
      break;
    }
  }
}

function drawCollectible(
  ctx: CanvasRenderingContext2D,
  item: CollectibleItem,
  timeMs: number,
): void {
  const bob = Math.round(Math.sin(timeMs * 0.006 + item.bobPhase) * 2);
  const x = Math.round(item.x);
  const y = Math.round(item.y + bob);

  const obsImg = runnerAssets.spritesObstacles;
  if (runnerAssets.obstaclesLoaded && obsImg) {
    const row = 0;
    const col = item.kind === 'kafal' ? 0 : 1;
    const drawH = item.kind === 'kafal' ? 16 : 20;
    const aspect = getGridSpriteAspect(obsImg, 2, 4, row, col);
    const drawW = Math.round(drawH * aspect);
    const dx = Math.round(x + item.size / 2 - drawW / 2);
    const dy = Math.round(y + item.size / 2 - drawH / 2);

    if (item.kind === 'chai') {
      ctx.fillStyle = 'rgba(244, 180, 26, 0.24)';
      ctx.fillRect(dx - 2, dy - 2, drawW + 4, drawH + 4);
    }
    drawGridSprite(ctx, obsImg, 2, 4, row, col, dx, dy, drawW, drawH);
    return;
  }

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
    // Hot Pahadi Chai kulhad
    ctx.fillStyle = 'rgba(244, 180, 26, 0.28)';
    ctx.fillRect(x - 2, y - 2, 18, 18);
    const steam = Math.floor(timeMs / 180) % 2;
    ctx.fillStyle = '#FFF6E5';
    ctx.fillRect(x + 4, y - 4 - steam, 2, 2);
    ctx.fillRect(x + 8, y - 5 + steam, 2, 2);

    ctx.fillStyle = '#160F1D';
    ctx.fillRect(x + 1, y + 1, 12, 12);
    ctx.fillStyle = '#B86B35';
    ctx.fillRect(x + 2, y + 3, 10, 9);
    ctx.fillStyle = '#D88C28';
    ctx.fillRect(x + 2, y + 2, 10, 3);
  }
}

function drawTopHud(
  ctx: CanvasRenderingContext2D,
  state: BhagDidaRenderState,
): void {
  const pred = PREDATOR_META[state.predator];
  const terrain = TERRAIN_CONFIGS[state.terrain];

  // Top-left: Predator name & Chase Gap meter
  const barW = 68;
  ctx.fillStyle = 'rgba(22, 21, 19, 0.84)';
  ctx.fillRect(10, 8, barW + 10, 22);
  ctx.font = 'bold 7px "Press Start 2P", monospace';
  ctx.fillStyle = pred.accentColor;
  ctx.fillText(pred.name, 15, 18);

  const gapRatio = Math.max(0, Math.min(1, state.chaseGap / CHASE_GAP_MAX));
  ctx.fillStyle = '#272420';
  ctx.fillRect(15, 21, barW, 5);
  ctx.fillStyle = gapRatio < 0.28 ? '#E0243C' : '#4CC38A';
  ctx.fillRect(15, 21, Math.max(2, Math.round(barW * gapRatio)), 5);

  // Top-right: Terrain Tag + Chai Sprint Bar
  ctx.font = 'bold 7px "Press Start 2P", monospace';
  ctx.fillStyle = 'rgba(22, 21, 19, 0.78)';
  ctx.fillRect(LOGICAL_WIDTH - 122, 8, 112, 15);
  ctx.fillStyle = '#EFE9DE';
  ctx.textAlign = 'right';
  ctx.fillText(terrain.label, LOGICAL_WIDTH - 14, 19);

  if (state.chaiActive) {
    const chaiW = 72;
    ctx.fillStyle = 'rgba(22, 21, 19, 0.84)';
    ctx.fillRect(LOGICAL_WIDTH - chaiW - 18, 25, chaiW + 8, 10);
    ctx.fillStyle = '#F4B41A';
    ctx.fillRect(
      LOGICAL_WIDTH - chaiW - 14,
      27,
      Math.max(2, Math.round(chaiW * state.chaiRatio)),
      6,
    );
  }

  ctx.textAlign = 'left';
}
