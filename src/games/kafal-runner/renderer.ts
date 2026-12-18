import { DIDA_THEME } from '../../shared/dida/theme';
import { type DidaAnimState, drawDida } from '../../shared/dida/sprite';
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
import { DIDA_HEIGHT, DIDA_PIXEL_SIZE, DIDA_WIDTH, LOGICAL_WIDTH } from './constants';
import type { KafalItem, Obstacle, Platform } from './spawner';

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface RenderState {
  timeMs: number;
  logicalHeight: number;
  groundY: number;
  scrollDistancePx: number;
  distanceMeters: number;
  didaX: number;
  didaY: number;
  didaState: DidaAnimState;
  didaFlash: boolean;
  character: RunnerCharacter;
  obstacles: Obstacle[];
  platforms: Platform[];
  kafals: KafalItem[];
  sceneryClouds: ActiveCloud[];
  sceneryProps: ActiveSceneryProp[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  shakeX: number;
  shakeY: number;
  isIdlePrompt: boolean;
}

interface SkyColors {
  top: string;
  mid: string;
  horizon: string;
  sun: string;
  starAlpha: number;
}

function getSkyForDistance(meters: number): SkyColors {
  // Cycle subtly every 600m: Dawn -> Mountain Morning -> Golden Dusk -> Starlit Night
  const phase = Math.floor((meters / 350) % 4);
  switch (phase) {
    case 0:
      return {
        top: '#243B6B',
        mid: '#4B6CA3',
        horizon: '#F2B880',
        sun: '#FFE082',
        starAlpha: 0.15,
      };
    case 1:
      return {
        top: '#1D4E89',
        mid: '#4589C4',
        horizon: '#A8DADC',
        sun: '#FFF3B0',
        starAlpha: 0,
      };
    case 2:
      return {
        top: '#321D47',
        mid: '#7A2E57',
        horizon: '#E98A56',
        sun: '#FF9F43',
        starAlpha: 0.35,
      };
    default:
      return {
        top: '#100D23',
        mid: '#1E1A42',
        horizon: '#3B2F63',
        sun: '#F4F8FF',
        starAlpha: 0.9,
      };
  }
}

export function renderKafalRunner(
  ctx: CanvasRenderingContext2D,
  state: RenderState,
): void {
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, LOGICAL_WIDTH, state.logicalHeight);
  ctx.save();
  ctx.translate(Math.round(state.shakeX), Math.round(state.shakeY));

  const { groundY, logicalHeight } = state;

  // 1. Layer 1 (Back 0.10x): Wide daytime trail backdrop (fallback to procedural sky/peaks)
  const drewBackdrop = drawParallaxBackdropLayer(
    ctx,
    runnerAssets.bgDayTrail,
    runnerAssets.bgDayLoaded,
    state.scrollDistancePx,
    groundY,
    LOGICAL_WIDTH,
    '#69B1E1',
  );

  if (!drewBackdrop) {
    const sky = getSkyForDistance(state.distanceMeters);
    const skyTopEnd = Math.max(48, Math.round(groundY * 0.38));
    const skyMidEnd = Math.max(skyTopEnd + 40, Math.round(groundY * 0.68));
    ctx.fillStyle = sky.top;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, skyTopEnd);
    ctx.fillStyle = sky.mid;
    ctx.fillRect(0, skyTopEnd, LOGICAL_WIDTH, skyMidEnd - skyTopEnd);
    ctx.fillStyle = sky.horizon;
    ctx.fillRect(0, skyMidEnd, LOGICAL_WIDTH, groundY - skyMidEnd);

    if (sky.starAlpha > 0) {
      ctx.fillStyle = `rgba(255, 246, 229, ${sky.starAlpha})`;
      const starCeiling = Math.max(60, skyMidEnd - 12);
      const starCount = logicalHeight > 360 ? 36 : 24;
      for (let i = 0; i < starCount; i++) {
        const sx = (i * 53 + 17) % LOGICAL_WIDTH;
        const sy = (i * 37 + 11) % starCeiling;
        const twinkle = (Math.floor(state.timeMs / 450) + i) % 4 === 0 ? 2 : 1;
        ctx.fillRect(sx, sy, twinkle, twinkle);
      }
    }

    const sunY = Math.round(groundY * 0.14);
    ctx.fillStyle = sky.sun;
    ctx.fillRect(306, sunY, 24, 24);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.fillRect(302, sunY - 4, 32, 32);

    drawHimalayanPeaks(ctx, state.scrollDistancePx * 0.08, groundY, logicalHeight);
  }

  // 2. Layer 2 (0.15x-0.25x): Sky clouds
  if (!drawParallaxCloudsLayer(ctx, state.sceneryClouds, groundY)) {
    drawClouds(ctx, state.scrollDistancePx * 0.14, groundY);
  }

  // 3. Layer 3 (0.45x-0.70x): Midground modular scenery props
  if (!drawParallaxPropsLayer(ctx, state.sceneryProps, groundY)) {
    drawPineRidge(ctx, state.scrollDistancePx * 0.24, groundY);
    drawTerracesAndVillage(ctx, state.scrollDistancePx * 0.48, state.timeMs, groundY);
  }

  // Atmospheric daytime haze to separate background & scenery from 1.0x foreground
  ctx.fillStyle = 'rgba(218, 236, 248, 0.22)';
  ctx.fillRect(0, 0, LOGICAL_WIDTH, groundY);

  // 4. Layer 4 (1.0x): Foreground trail, platforms, obstacles, pickups & Dida
  drawGroundTrail(ctx, state.scrollDistancePx, groundY, logicalHeight);

  // 7. Platforms (Machan Wooden Bridges)
  for (const plat of state.platforms) {
    drawPlatform(ctx, plat);
  }

  // 8. Obstacles
  for (const obs of state.obstacles) {
    drawObstacle(ctx, obs, state.timeMs);
  }

  // 9. Kafal Berries
  for (const item of state.kafals) {
    if (!item.collected) {
      drawKafal(ctx, item, state.timeMs);
    }
  }

  // 10. Mascot: Garhwali Dida / Dadi (sprite sheet with procedural fallback)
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

  // 11. Particles & Floating Score Popups
  for (const p of state.particles) {
    ctx.fillStyle = p.color;
    ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
  }

  for (const ft of state.floatingTexts) {
    ctx.font = 'bold 9px "Press Start 2P", monospace';
    ctx.fillStyle = '#160F1D';
    ctx.fillText(ft.text, Math.round(ft.x) + 1, Math.round(ft.y) + 1);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
  }

  // 12. Idle Ready Banner
  if (state.isIdlePrompt) {
    const bannerY = Math.round(groundY * 0.44);
    ctx.fillStyle = 'rgba(22, 21, 19, 0.90)';
    ctx.fillRect(62, bannerY, LOGICAL_WIDTH - 124, 52);
    ctx.strokeStyle = 'rgba(239, 233, 222, 0.20)';
    ctx.lineWidth = 1;
    ctx.strokeRect(62.5, bannerY + 0.5, LOGICAL_WIDTH - 125, 51);

    ctx.textAlign = 'center';
    ctx.font = '10px "Press Start 2P", monospace';
    ctx.fillStyle = '#EFE9DE';
    ctx.fillText('Kafal Runner', LOGICAL_WIDTH / 2, bannerY + 21);

    ctx.font = '7px "Press Start 2P", monospace';
    ctx.fillStyle = '#ABA396';
    ctx.fillText('Tap or Space to run', LOGICAL_WIDTH / 2, bannerY + 40);
    ctx.textAlign = 'left';
  }

  ctx.restore();
}

function drawHimalayanPeaks(
  ctx: CanvasRenderingContext2D,
  offset: number,
  groundY: number,
  logicalHeight: number,
): void {
  const tileW = 192;
  const shift = Math.floor(offset) % tileW;
  const baseY = groundY - 48;
  const extraSky = Math.max(0, logicalHeight - 240);

  for (let start = -shift; start < LOGICAL_WIDTH + tileW; start += tileW) {
    const peaks = [
      {
        cx: start + 48,
        peakY: baseY - 94 - Math.round(extraSky * 0.42),
        halfW: 66 + Math.round(extraSky * 0.14),
      },
      {
        cx: start + 136,
        peakY: baseY - 108 - Math.round(extraSky * 0.52),
        halfW: 78 + Math.round(extraSky * 0.16),
      },
    ];
    for (const pk of peaks) {
      for (let y = pk.peakY; y < baseY; y += 3) {
        const progress = (y - pk.peakY) / (baseY - pk.peakY);
        const w = Math.max(4, Math.floor(progress * pk.halfW));
        ctx.fillStyle = progress < 0.42 ? DIDA_THEME.himalayaSnow : '#7189B0';
        ctx.fillRect(pk.cx - w, y, w, 3);
        ctx.fillStyle = progress < 0.36 ? DIDA_THEME.himalayaShade : '#4C628A';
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
  const c1Y = Math.round(groundY * 0.16);
  const c2Y = Math.round(groundY * 0.25);
  const c3Y = Math.round(groundY * 0.34);
  ctx.fillStyle = 'rgba(255, 246, 229, 0.72)';

  for (let start = -shift; start < LOGICAL_WIDTH + tileW; start += tileW) {
    ctx.fillRect(start + 24, c1Y, 34, 6);
    ctx.fillRect(start + 30, c1Y - 6, 20, 6);
    ctx.fillRect(start + 138, c2Y, 28, 5);
    ctx.fillRect(start + 144, c2Y - 5, 14, 5);
    if (groundY > 250) {
      ctx.fillRect(start + 74, c3Y, 24, 5);
      ctx.fillRect(start + 80, c3Y - 4, 12, 4);
    }
  }
}

function drawPineRidge(
  ctx: CanvasRenderingContext2D,
  offset: number,
  groundY: number,
): void {
  const tileW = 128;
  const shift = Math.floor(offset) % tileW;
  const ridgeY = groundY - 56;

  // Solid forest hill base
  ctx.fillStyle = DIDA_THEME.pineDark;
  ctx.fillRect(0, ridgeY, LOGICAL_WIDTH, 32);

  for (let start = -shift; start < LOGICAL_WIDTH + tileW; start += tileW) {
    const treeXs = [10, 28, 48, 72, 92, 114];
    for (let i = 0; i < treeXs.length; i++) {
      const tx = start + treeXs[i];
      const th = i % 2 === 0 ? 22 : 17;
      const topY = ridgeY - th;
      ctx.fillStyle = i % 2 === 0 ? DIDA_THEME.pineDark : DIDA_THEME.pineMid;
      ctx.fillRect(tx + 4, topY, 2, 4);
      ctx.fillRect(tx + 2, topY + 4, 6, 5);
      ctx.fillRect(tx, topY + 9, 10, 6);
      ctx.fillRect(tx - 2, topY + 15, 14, 7);
    }
  }
}

function drawTerracesAndVillage(
  ctx: CanvasRenderingContext2D,
  offset: number,
  timeMs: number,
  groundY: number,
): void {
  const tileW = 256;
  const shift = Math.floor(offset) % tileW;

  // Terraced khet bands
  ctx.fillStyle = DIDA_THEME.terraceDark;
  ctx.fillRect(0, groundY - 38, LOGICAL_WIDTH, 18);
  ctx.fillStyle = DIDA_THEME.terraceLight;
  ctx.fillRect(0, groundY - 22, LOGICAL_WIDTH, 22);

  for (let start = -shift; start < LOGICAL_WIDTH + tileW; start += tileW) {
    // Golden millet terrace strip
    ctx.fillStyle = DIDA_THEME.terraceGold;
    ctx.fillRect(start + 16, groundY - 30, 74, 6);
    ctx.fillRect(start + 148, groundY - 32, 64, 6);

    // Terrace stone retaining ledges
    ctx.fillStyle = '#5D534A';
    ctx.fillRect(start + 16, groundY - 24, 74, 2);
    ctx.fillRect(start + 148, groundY - 26, 64, 2);

    // Traditional Garhwali Pathal House (Stone + Slate Roof + Carved Wood Balcony)
    const hx = start + 98;
    const hy = groundY - 60;
    ctx.fillStyle = '#D9CBB8';
    ctx.fillRect(hx, hy + 10, 32, 24);
    ctx.fillStyle = '#A89882';
    ctx.fillRect(hx + 2, hy + 24, 28, 10);
    ctx.fillStyle = DIDA_THEME.deodarWood;
    ctx.fillRect(hx - 2, hy + 18, 36, 4);
    ctx.fillRect(hx + 12, hy + 22, 8, 12);
    ctx.fillStyle = '#F4B41A';
    ctx.fillRect(hx + 5, hy + 13, 5, 5);
    ctx.fillRect(hx + 22, hy + 13, 5, 5);
    ctx.fillStyle = DIDA_THEME.pathalSlate;
    ctx.fillRect(hx - 4, hy + 7, 40, 4);
    ctx.fillRect(hx, hy + 3, 32, 4);
    ctx.fillRect(hx + 6, hy, 20, 3);

    // Distant Jhula Pul (Suspension Bridge) cables & fluttering flags
    const bx = start + 196;
    const by = groundY - 50;
    ctx.fillStyle = '#6B7280';
    ctx.fillRect(bx, by, 3, 24);
    ctx.fillRect(bx + 44, by, 3, 24);
    ctx.fillStyle = '#9CA3AF';
    ctx.fillRect(bx + 3, by + 6, 41, 2);
    ctx.fillRect(bx + 3, by + 16, 41, 2);
    const flutter = Math.floor(timeMs / 240) % 2;
    ctx.fillStyle = '#E0243C';
    ctx.fillRect(bx + 12, by + 8 + flutter, 4, 3);
    ctx.fillStyle = '#F4B41A';
    ctx.fillRect(bx + 24, by + 8 + (1 - flutter), 4, 3);
    ctx.fillStyle = '#FFF6E5';
    ctx.fillRect(bx + 36, by + 8 + flutter, 4, 3);
  }
}

function drawGroundTrail(
  ctx: CanvasRenderingContext2D,
  offset: number,
  groundY: number,
  logicalHeight: number,
): void {
  const groundImg = runnerAssets.spritesTrailPlatforms;
  if (runnerAssets.trailPlatformsLoaded && groundImg) {
    // Solid earthen backing from groundY downward so tucked building bases stay concealed behind the trail lip
    ctx.fillStyle = '#4A311E';
    ctx.fillRect(0, groundY + 1, LOGICAL_WIDTH, Math.max(0, logicalHeight - (groundY + 1)));
    ctx.fillStyle = '#382415';
    ctx.fillRect(0, groundY + 38, LOGICAL_WIDTH, Math.max(0, logicalHeight - (groundY + 38)));

    const tileW = 48;
    const tileH = 44;
    const tileIdx = Math.floor(offset / tileW);
    const shift = Math.floor(offset) % tileW;
    let idx = tileIdx;

    for (let x = -shift; x < LOGICAL_WIDTH + tileW; x += tileW) {
      const col = idx % 2 === 0 ? 0 : 1;
      drawGridSprite(
        ctx,
        groundImg,
        3,
        5,
        1,
        col,
        x,
        groundY - 4,
        tileW + 1,
        tileH,
      );
      idx++;
    }
    return;
  }

  // Lush grass lip (procedural fallback)
  ctx.fillStyle = '#4C8C4A';
  ctx.fillRect(0, groundY, LOGICAL_WIDTH, 5);
  ctx.fillStyle = '#72B043';
  ctx.fillRect(0, groundY, LOGICAL_WIDTH, 2);

  // Dirt/cobble mountain trail
  ctx.fillStyle = '#7A5438';
  ctx.fillRect(0, groundY + 5, LOGICAL_WIDTH, logicalHeight - (groundY + 5));
  ctx.fillStyle = '#5B3D28';
  ctx.fillRect(0, groundY + 22, LOGICAL_WIDTH, logicalHeight - (groundY + 22));
  if (logicalHeight - groundY > 64) {
    ctx.fillStyle = '#432B1B';
    ctx.fillRect(0, groundY + 52, LOGICAL_WIDTH, logicalHeight - (groundY + 52));
  }

  // Scrolling cobble stones & grass tufts
  const tileW = 48;
  const shift = Math.floor(offset) % tileW;
  for (let start = -shift; start < LOGICAL_WIDTH + tileW; start += tileW) {
    ctx.fillStyle = '#9C7352';
    ctx.fillRect(start + 6, groundY + 9, 8, 4);
    ctx.fillRect(start + 26, groundY + 14, 10, 4);

    ctx.fillStyle = '#432B1B';
    ctx.fillRect(start + 14, groundY + 28, 12, 4);
    ctx.fillRect(start + 34, groundY + 34, 8, 4);

    // Grass blade accent
    ctx.fillStyle = '#72B043';
    ctx.fillRect(start + 18, groundY - 2, 2, 2);
    ctx.fillRect(start + 40, groundY - 2, 2, 2);
  }
}

function drawPlatform(ctx: CanvasRenderingContext2D, plat: Platform): void {
  const x = Math.round(plat.x);
  const y = Math.round(plat.y);
  const platImg = runnerAssets.spritesTrailPlatforms;

  if (runnerAssets.trailPlatformsLoaded && platImg) {
    let col = 2;
    let drawH = 14;
    if (plat.width >= 60) {
      col = 0; // wide lashed log platform
      drawH = 16;
    } else if (plat.width >= 44) {
      col = 1; // sturdy wooden deck with posts
      drawH = 22;
    }
    drawGridSprite(ctx, platImg, 3, 5, 0, col, x - 2, y - 2, plat.width + 4, drawH);
    return;
  }

  // Deodar wooden machan deck (procedural fallback)
  ctx.fillStyle = '#160F1D';
  ctx.fillRect(x, y, plat.width, plat.height);
  ctx.fillStyle = DIDA_THEME.deodarWood;
  ctx.fillRect(x + 1, y + 1, plat.width - 2, plat.height - 2);
  ctx.fillStyle = '#A8693B';
  ctx.fillRect(x + 2, y + 1, plat.width - 4, 3);
  // Rope lashings
  ctx.fillStyle = '#F4B41A';
  ctx.fillRect(x + 6, y + 1, 3, plat.height - 2);
  ctx.fillRect(x + plat.width - 9, y + 1, 3, plat.height - 2);
}

function drawObstacle(
  ctx: CanvasRenderingContext2D,
  obs: Obstacle,
  timeMs: number,
): void {
  const x = Math.round(obs.x);
  const y = Math.round(obs.y);
  const obsImg = runnerAssets.spritesObstacles;

  if (runnerAssets.obstaclesLoaded && obsImg && obs.kind !== 'crow') {
    const spriteCell: Record<Exclude<Obstacle['kind'], 'crow'>, [number, number, number]> = {
      bush: [0, 2, 24],
      boulder: [0, 3, 22],
      log: [1, 0, 20],
    };
    const [row, col, drawH] = spriteCell[obs.kind];
    const aspect = getGridSpriteAspect(obsImg, 2, 4, row, col);
    const drawW = Math.max(obs.width, Math.round(drawH * aspect));
    const dx = Math.round(obs.x + obs.width / 2 - drawW / 2);
    const dy = Math.round(obs.y + obs.height - drawH + 3);
    drawContactShadow(
      ctx,
      obs.x + obs.width / 2,
      obs.y + obs.height + 2,
      drawW * 0.45,
      3,
      0.35,
    );
    drawGridSprite(ctx, obsImg, 2, 4, row, col, dx, dy, drawW, drawH);
    return;
  }

  switch (obs.kind) {
    case 'boulder': {
      // Mossy Himalayan stone
      ctx.fillStyle = '#160F1D';
      ctx.fillRect(x + 2, y, obs.width - 4, obs.height);
      ctx.fillRect(x, y + 4, obs.width, obs.height - 4);
      ctx.fillStyle = '#6A7385';
      ctx.fillRect(x + 2, y + 2, obs.width - 4, obs.height - 4);
      ctx.fillStyle = '#8F99AD';
      ctx.fillRect(x + 4, y + 3, obs.width - 10, 5);
      // Green moss patch
      ctx.fillStyle = '#4C8C4A';
      ctx.fillRect(x + 4, y + 2, 7, 3);
      break;
    }

    case 'bush': {
      // Kilmora thorny barberry bush
      ctx.fillStyle = '#160F1D';
      ctx.fillRect(x + 3, y + 2, obs.width - 6, obs.height - 2);
      ctx.fillRect(x, y + 6, obs.width, obs.height - 6);
      ctx.fillStyle = '#1E4631';
      ctx.fillRect(x + 2, y + 4, obs.width - 4, obs.height - 5);
      ctx.fillStyle = '#2E6B47';
      ctx.fillRect(x + 4, y + 5, obs.width - 8, 7);
      // Sharp yellow thorns / spikes
      ctx.fillStyle = '#F4B41A';
      ctx.fillRect(x + 5, y, 2, 4);
      ctx.fillRect(x + 11, y - 1, 2, 5);
      ctx.fillRect(x + 17, y + 1, 2, 4);
      break;
    }

    case 'log': {
      // Stacked cut deodar logs
      ctx.fillStyle = '#160F1D';
      ctx.fillRect(x, y, obs.width, obs.height);
      ctx.fillStyle = '#6E4022';
      ctx.fillRect(x + 2, y + 2, obs.width - 4, obs.height - 4);
      ctx.fillStyle = '#9C6239';
      ctx.fillRect(x + 2, y + 2, obs.width - 10, 4);
      // Cut timber rings on right face
      ctx.fillStyle = '#E5C08D';
      ctx.fillRect(x + obs.width - 7, y + 3, 5, obs.height - 6);
      ctx.fillStyle = '#865222';
      ctx.fillRect(x + obs.width - 5, y + 6, 2, 3);
      break;
    }

    case 'crow': {
      // Swooping Himalayan crow (Kaga) with articulated wings & slate plumage highlight
      const wingUp = Math.floor((timeMs + obs.bobPhase * 100) / 140) % 2 === 0;
      const cy = y + (wingUp ? -1 : 1);
      // Fanned tail feathers
      ctx.fillStyle = '#24293D';
      ctx.fillRect(x + 15, cy + 4, 6, 3);
      ctx.fillRect(x + 17, cy + 3, 4, 2);
      // Sleek body + head
      ctx.fillStyle = '#24293D';
      ctx.fillRect(x + 5, cy + 4, 11, 6);
      ctx.fillRect(x + 2, cy + 3, 5, 5);
      // Slate wing & crisp top edge highlight so silhouette never looks like a flat black box
      ctx.fillStyle = '#3D4866';
      if (wingUp) {
        ctx.fillRect(x + 6, cy - 2, 9, 6);
        ctx.fillStyle = '#6D7B9C';
        ctx.fillRect(x + 7, cy - 2, 7, 2);
      } else {
        ctx.fillRect(x + 6, cy + 8, 9, 5);
        ctx.fillStyle = '#6D7B9C';
        ctx.fillRect(x + 7, cy + 11, 7, 2);
      }
      // Beak & glint eye
      ctx.fillStyle = '#F4B41A';
      ctx.fillRect(x - 2, cy + 5, 4, 2);
      ctx.fillStyle = '#FFF6E5';
      ctx.fillRect(x + 3, cy + 4, 2, 2);
      break;
    }
  }
}

function drawKafal(
  ctx: CanvasRenderingContext2D,
  item: KafalItem,
  timeMs: number,
): void {
  const bob = Math.round(Math.sin(timeMs * 0.006 + item.bobPhase) * 2);
  const x = Math.round(item.x);
  const y = Math.round(item.y + bob);
  const s = item.size;

  const obsImg = runnerAssets.spritesObstacles;
  if (runnerAssets.obstaclesLoaded && obsImg) {
    const drawH = item.golden ? 19 : 16;
    const aspect = getGridSpriteAspect(obsImg, 2, 4, 0, 0);
    const drawW = Math.round(drawH * aspect);
    const dx = Math.round(x + s / 2 - drawW / 2);
    const dy = Math.round(y + s / 2 - drawH / 2);
    drawGridSprite(ctx, obsImg, 2, 4, 0, 0, dx, dy, drawW, drawH);
    if (item.golden) {
      ctx.fillStyle = '#F4B41A';
      ctx.fillRect(dx - 3, dy + 2, 2, 2);
      ctx.fillRect(dx + drawW + 1, dy + drawH - 4, 2, 2);
    }
    return;
  }

  // Leaf stem
  ctx.fillStyle = '#72B043';
  ctx.fillRect(x + 4, y - 2, 4, 2);

  // Dark pixel outline
  ctx.fillStyle = '#160F1D';
  ctx.fillRect(x + 1, y, s - 2, s);
  ctx.fillRect(x, y + 1, s, s - 2);

  // Berry fill
  ctx.fillStyle = item.golden ? '#F4B41A' : DIDA_THEME.kafalRed;
  ctx.fillRect(x + 2, y + 1, s - 4, s - 2);
  ctx.fillRect(x + 1, y + 2, s - 2, s - 4);

  // Highlight drupelet
  ctx.fillStyle = item.golden ? '#FFF6E5' : DIDA_THEME.kafalHighlight;
  ctx.fillRect(x + 3, y + 3, 2, 2);
}
