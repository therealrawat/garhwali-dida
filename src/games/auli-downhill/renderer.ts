import { getAsset } from '../../shared/assetLoader';
import { DIDA_THEME } from '../../shared/dida/theme';
import { type DidaAnimState, drawDida } from '../../shared/dida/sprite';
import {
  drawGridSprite,
  getGridSpriteAspect,
} from '../../shared/runnerAssets';
import type { RunnerCharacter } from '../../shared/types';
import { DIDA_PIXEL_SIZE, LOGICAL_WIDTH } from './constants';
import type {
  BoulderEntity,
  CollectibleEntity,
  FloatingText,
  RampEntity,
  SkiTrackPoint,
  SlalomGateEntity,
  SnowFlake,
  SnowLeopardState,
  SnowParticle,
  TreeEntity,
} from './types';

const SPRITES_AULI_SRC = '/assets/auli-downhill/sprites-auli.png';
const AULI_SHEET_ROWS = 4;
const AULI_SHEET_COLS = 6;

export interface AuliRenderState {
  timeMs: number;
  logicalHeight: number;
  scrollDistancePx: number;
  didaX: number;
  didaY: number;
  jumpHeight: number;
  didaState: DidaAnimState;
  didaFlash: boolean;
  character: RunnerCharacter;
  chaiActive: boolean;
  chaiRatio: number;
  tracks: SkiTrackPoint[];
  trees: TreeEntity[];
  boulders: BoulderEntity[];
  gates: SlalomGateEntity[];
  ramps: RampEntity[];
  collectibles: CollectibleEntity[];
  snowFlakes: SnowFlake[];
  particles: SnowParticle[];
  floatingTexts: FloatingText[];
  leopard: SnowLeopardState;
  shakeX: number;
  shakeY: number;
  isIdlePrompt: boolean;
}

export function renderAuliDownhill(
  ctx: CanvasRenderingContext2D,
  state: AuliRenderState,
): void {
  const { logicalHeight, scrollDistancePx } = state;

  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, LOGICAL_WIDTH, logicalHeight);
  ctx.save();
  ctx.translate(Math.round(state.shakeX), Math.round(state.shakeY));

  const spritesAuli = getAsset(SPRITES_AULI_SRC);

  // 1. Crisp Top-Down Snowy Auli Slope Surface (soft off-white #F2F7FB for eye comfort)
  ctx.fillStyle = '#F2F7FB';
  ctx.fillRect(0, 0, LOGICAL_WIDTH, logicalHeight);

  // Subtle side tree-line snowbank grooming borders
  ctx.fillStyle = '#E7F0F8';
  ctx.fillRect(0, 0, 10, logicalHeight);
  ctx.fillRect(LOGICAL_WIDTH - 10, 0, 10, logicalHeight);

  // 2. Top-down snow texture lines, parallel ski-track grooves & snow flecks at 1.0x slope speed
  drawTopDownSnowSurface(ctx, scrollDistancePx, logicalHeight);

  // 3. Start Prayer Flags Banner (scrolls upward away from start)
  const startBannerY = Math.max(12, state.didaY - 30) - scrollDistancePx;
  if (startBannerY > -40) {
    drawStartPrayerFlags(ctx, startBannerY, state.timeMs, spritesAuli);
  }

  // 4. Twin Ski Tracks left in the snow behind Dida
  drawSkiTracks(ctx, state.tracks);

  // 5. Wooden Jump Ramps (underneath Dida & trees)
  for (const ramp of state.ramps) {
    drawRamp(ctx, ramp, spritesAuli);
  }

  // 6. Slalom Gate Lines & Poles
  for (const gate of state.gates) {
    drawSlalomGate(ctx, gate, state.timeMs, spritesAuli);
  }

  // 7. Collectibles (Wild Kafals & Steaming Pahadi Chai)
  for (const item of state.collectibles) {
    if (!item.collected) {
      drawCollectible(ctx, item, state.timeMs, spritesAuli);
    }
  }

  // 8. Snowy Boulders & Stumps
  for (const b of state.boulders) {
    drawBoulder(ctx, b, spritesAuli);
  }

  // 9. Depth-sorted Deodar Pines, Dida, and Snow Leopard by bottom snow contact Y
  type DepthItem =
    | { sortY: number; kind: 'tree'; tree: TreeEntity }
    | { sortY: number; kind: 'dida' }
    | { sortY: number; kind: 'leopard' };

  const depthItems: DepthItem[] = state.trees.map((tree) => ({
    sortY: tree.y + tree.height,
    kind: 'tree',
    tree,
  }));

  depthItems.push({
    sortY: state.didaY + 40 + (state.jumpHeight > 2 ? 120 : 0),
    kind: 'dida',
  });

  if (state.leopard.active) {
    depthItems.push({
      sortY: state.leopard.y + 24,
      kind: 'leopard',
    });
  }

  depthItems.sort((a, b) => a.sortY - b.sortY);

  for (const item of depthItems) {
    if (item.kind === 'tree') {
      drawTree(ctx, item.tree, spritesAuli);
    } else if (item.kind === 'dida') {
      drawSkierDida(ctx, state, spritesAuli);
    } else {
      drawSnowLeopard(ctx, state.leopard, state.timeMs, spritesAuli);
    }
  }

  // 10. Snow Spray & Burst Particles
  for (const p of state.particles) {
    ctx.fillStyle = p.color;
    ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
  }

  // 11. Ambient Soft Drifting Snowflakes
  for (let i = 0; i < state.snowFlakes.length; i++) {
    const flake = state.snowFlakes[i];
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(210, 228, 245, 0.72)' : 'rgba(255, 255, 255, 0.65)';
    ctx.fillRect(Math.round(flake.x), Math.round(flake.y), flake.size, flake.size);
  }

  // 12. Floating Popups
  for (const ft of state.floatingTexts) {
    ctx.font = 'bold 8px "Press Start 2P", monospace';
    ctx.fillStyle = '#160F1D';
    ctx.fillText(ft.text, Math.round(ft.x) + 1, Math.round(ft.y) + 1);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
  }

  // 13. HUD Layer (drawn last after all world entities, berries, and snow)
  if (state.chaiActive) {
    const barW = 76;
    ctx.fillStyle = 'rgba(22, 21, 19, 0.86)';
    ctx.fillRect(10, 8, barW + 10, 23);
    ctx.strokeStyle = '#F4B41A';
    ctx.lineWidth = 1;
    ctx.strokeRect(10.5, 8.5, barW + 9, 22);

    ctx.font = 'bold 7px "Press Start 2P", monospace';
    ctx.fillStyle = '#EFE9DE';
    ctx.fillText('CHAI BOOST', 15, 19);

    if (spritesAuli) {
      const iconAspect = getGridSpriteAspect(
        spritesAuli,
        AULI_SHEET_ROWS,
        AULI_SHEET_COLS,
        3,
        4,
      );
      const iconH = 10;
      const iconW = Math.max(8, Math.round(iconH * iconAspect));
      drawGridSprite(
        ctx,
        spritesAuli,
        AULI_SHEET_ROWS,
        AULI_SHEET_COLS,
        3,
        4,
        15 + barW - iconW,
        10,
        iconW,
        iconH,
      );
    }

    ctx.fillStyle = '#272420';
    ctx.fillRect(15, 22, barW, 5);
    ctx.fillStyle = '#F4B41A';
    ctx.fillRect(15, 22, Math.max(2, Math.round(barW * state.chaiRatio)), 5);
  }

  if (state.leopard.active) {
    const flash = Math.floor(state.timeMs / 240) % 2 === 0;
    ctx.font = 'bold 7px "Press Start 2P", monospace';
    ctx.fillStyle = flash ? '#9E2A2B' : '#4B5568';
    ctx.textAlign = 'right';
    ctx.fillText('SNOW LEOPARD', LOGICAL_WIDTH - 12, 19);
    ctx.textAlign = 'left';
  }

  // 15. Idle Ready Prompt
  if (state.isIdlePrompt) {
    const pulse = Math.floor(state.timeMs / 420) % 2 === 0;
    const bannerY = Math.round(logicalHeight * 0.45);
    ctx.fillStyle = 'rgba(22, 21, 19, 0.82)';
    ctx.fillRect(54, bannerY, LOGICAL_WIDTH - 108, 54);
    ctx.strokeStyle = '#EFE9DE';
    ctx.lineWidth = 2;
    ctx.strokeRect(55, bannerY + 1, LOGICAL_WIDTH - 110, 52);

    ctx.textAlign = 'center';
    ctx.font = 'bold 10px "Press Start 2P", monospace';
    ctx.fillStyle = '#EFE9DE';
    ctx.fillText('AULI DOWNHILL', LOGICAL_WIDTH / 2, bannerY + 21);

    ctx.font = '8px "Press Start 2P", monospace';
    ctx.fillStyle = pulse ? '#F4B41A' : '#EFE9DE';
    ctx.fillText('DRAG OR ARROWS TO SKI', LOGICAL_WIDTH / 2, bannerY + 41);
    ctx.textAlign = 'left';
  }

  ctx.restore();
}

function drawSnowShadow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  groundY: number,
  rx: number,
  ry = 3.5,
): void {
  ctx.save();
  ctx.fillStyle = 'rgba(30, 58, 95, 0.20)';
  ctx.beginPath();
  ctx.ellipse(
    Math.round(cx),
    Math.round(groundY),
    Math.max(2, Math.round(rx)),
    Math.max(2, Math.round(ry)),
    0,
    0,
    Math.PI * 2,
  );
  ctx.fill();
  ctx.restore();
}

function drawTopDownSnowSurface(
  ctx: CanvasRenderingContext2D,
  scrollDistancePx: number,
  logicalHeight: number,
): void {
  const tileH = 128;
  const shift = Math.floor(scrollDistancePx) % tileH;

  ctx.save();
  for (let y = -shift; y < logicalHeight + tileH; y += tileH) {
    // Subtle top-down groomed slope ripples & soft wind-swept bands
    ctx.fillStyle = '#E6EFF7';
    ctx.fillRect(18, y + 18, 64, 2);
    ctx.fillRect(284, y + 48, 72, 2);
    ctx.fillRect(112, y + 92, 54, 2);

    ctx.fillStyle = '#F7FAFD';
    ctx.fillRect(36, y + 20, 44, 1);
    ctx.fillRect(240, y + 84, 58, 2);
    ctx.fillRect(156, y + 34, 48, 1);

    // Faint parallel pre-carved ski-track grooves scrolling upward at 1.0x speed
    ctx.fillStyle = 'rgba(196, 218, 238, 0.46)';
    for (let s = 0; s < 5; s++) {
      const segY = y + 8 + s * 10;
      const dx = Math.floor(s * 0.6);
      ctx.fillRect(72 + dx, segY, 2, 7);
      ctx.fillRect(79 + dx, segY, 2, 7);
    }
    for (let s = 0; s < 5; s++) {
      const segY = y + 58 + s * 10;
      const dx = Math.floor(s * 0.5);
      ctx.fillRect(298 - dx, segY, 2, 7);
      ctx.fillRect(305 - dx, segY, 2, 7);
    }

    // Soft diagonal wind streaks across the snow surface
    ctx.fillStyle = '#E4EEF6';
    for (let d = 0; d < 7; d++) {
      ctx.fillRect(184 + d * 4, y + 108 + d * 2, 4, 1);
      ctx.fillRect(28 + d * 4, y + 74 - d, 4, 1);
      ctx.fillRect(230 + d * 3, y + 24 + d, 3, 1);
    }

    // Gentle snow texture flecks
    ctx.fillStyle = '#DCE8F3';
    ctx.fillRect(52, y + 40, 2, 2);
    ctx.fillRect(142, y + 66, 2, 2);
    ctx.fillRect(216, y + 22, 2, 2);
    ctx.fillRect(334, y + 98, 2, 2);
    ctx.fillRect(262, y + 120, 2, 2);

    ctx.fillStyle = '#EAF2FA';
    ctx.fillRect(96, y + 14, 2, 2);
    ctx.fillRect(178, y + 78, 2, 2);
    ctx.fillRect(248, y + 44, 2, 2);
    ctx.fillRect(318, y + 28, 2, 2);
    ctx.fillRect(42, y + 104, 2, 2);
  }
  ctx.restore();
}

function drawStartPrayerFlags(
  ctx: CanvasRenderingContext2D,
  y: number,
  timeMs: number,
  spritesAuli?: HTMLImageElement,
): void {
  // Overhead cord
  ctx.fillStyle = '#4B5568';
  ctx.fillRect(51, y + 3, LOGICAL_WIDTH - 102, 2);

  if (spritesAuli) {
    const signAspect = getGridSpriteAspect(
      spritesAuli,
      AULI_SHEET_ROWS,
      AULI_SHEET_COLS,
      3,
      5,
    );
    const sh = 24;
    const sw = Math.round(sh * signAspect);
    drawSnowShadow(ctx, 48, y + 23, sw * 0.4, 2.5);
    drawSnowShadow(ctx, LOGICAL_WIDTH - 48, y + 23, sw * 0.4, 2.5);
    drawGridSprite(
      ctx,
      spritesAuli,
      AULI_SHEET_ROWS,
      AULI_SHEET_COLS,
      3,
      5,
      Math.round(48 - sw / 2),
      Math.round(y),
      sw,
      sh,
    );
    drawGridSprite(
      ctx,
      spritesAuli,
      AULI_SHEET_ROWS,
      AULI_SHEET_COLS,
      3,
      5,
      Math.round(LOGICAL_WIDTH - 48 - sw / 2),
      Math.round(y),
      sw,
      sh,
      true,
    );
  } else {
    // Timber start posts
    ctx.fillStyle = DIDA_THEME.deodarWood;
    ctx.fillRect(46, y, 5, 24);
    ctx.fillRect(LOGICAL_WIDTH - 51, y, 5, 24);
  }

  const colors = ['#E0243C', '#F4B41A', '#FFF6E5', '#3A86B8', '#4C8C4A'];
  for (let i = 0; i < 12; i++) {
    const fx = 62 + i * 22;
    const flutter = Math.floor((timeMs + i * 90) / 180) % 2;
    ctx.fillStyle = colors[i % colors.length];
    ctx.fillRect(fx, y + 5 + flutter, 10, 7);
  }
}

function drawSkiTracks(
  ctx: CanvasRenderingContext2D,
  tracks: SkiTrackPoint[],
): void {
  for (let i = 1; i < tracks.length; i++) {
    const prev = tracks[i - 1];
    const curr = tracks[i];
    if (curr.y < -10 || prev.y - curr.y > 18) continue;

    ctx.fillStyle = `rgba(164, 192, 224, ${curr.alpha.toFixed(2)})`;
    // Left and right twin ski tracks
    ctx.fillRect(Math.round(curr.x - 5), Math.round(curr.y), 2, 4);
    ctx.fillRect(Math.round(curr.x + 4), Math.round(curr.y), 2, 4);
  }
}

function drawRamp(
  ctx: CanvasRenderingContext2D,
  ramp: RampEntity,
  spritesAuli?: HTMLImageElement,
): void {
  const x = Math.round(ramp.x);
  const y = Math.round(ramp.y);

  drawSnowShadow(
    ctx,
    x + ramp.width / 2,
    y + ramp.height,
    ramp.width * 0.46,
    3,
  );

  if (spritesAuli) {
    const aspect = getGridSpriteAspect(
      spritesAuli,
      AULI_SHEET_ROWS,
      AULI_SHEET_COLS,
      2,
      2,
    );
    const dh = ramp.height + 6;
    const dw = Math.max(ramp.width, Math.round(dh * aspect));
    drawGridSprite(
      ctx,
      spritesAuli,
      AULI_SHEET_ROWS,
      AULI_SHEET_COLS,
      2,
      2,
      Math.round(x + ramp.width / 2 - dw / 2),
      Math.round(y + ramp.height - dh),
      dw,
      dh,
    );
    return;
  }

  // Timber deck fallback
  ctx.fillStyle = '#160F1D';
  ctx.fillRect(x, y, ramp.width, ramp.height);
  ctx.fillStyle = DIDA_THEME.deodarWood;
  ctx.fillRect(x + 1, y + 1, ramp.width - 2, ramp.height - 2);
  ctx.fillStyle = '#A8693B';
  ctx.fillRect(x + 2, y + 2, ramp.width - 4, ramp.height - 6);

  // Yellow launch chevrons pointing downhill
  ctx.fillStyle = '#F4B41A';
  const cx = x + Math.floor(ramp.width / 2);
  ctx.fillRect(cx - 5, y + 5, 3, 2);
  ctx.fillRect(cx + 2, y + 5, 3, 2);
  ctx.fillRect(cx - 2, y + 7, 4, 2);

  ctx.fillRect(cx - 5, y + 10, 3, 2);
  ctx.fillRect(cx + 2, y + 10, 3, 2);
  ctx.fillRect(cx - 2, y + 12, 4, 2);
}

function drawSlalomGate(
  ctx: CanvasRenderingContext2D,
  gate: SlalomGateEntity,
  timeMs: number,
  spritesAuli?: HTMLImageElement,
): void {
  const lx = Math.round(gate.x);
  const rx = Math.round(gate.x + gate.gapWidth);
  const y = Math.round(gate.y);

  // Subtle snow line across gate opening
  ctx.fillStyle =
    gate.status === 'passed'
      ? 'rgba(76, 195, 138, 0.32)'
      : gate.status === 'missed'
        ? 'rgba(133, 126, 115, 0.22)'
        : 'rgba(158, 42, 43, 0.22)';
  ctx.fillRect(lx + 4, y + 14, gate.gapWidth - 8, 3);

  drawSnowShadow(ctx, lx + 2, y + 17, 5, 2.5);
  drawSnowShadow(ctx, rx - 2, y + 17, 5, 2.5);

  if (spritesAuli) {
    const redAspect = getGridSpriteAspect(
      spritesAuli,
      AULI_SHEET_ROWS,
      AULI_SHEET_COLS,
      2,
      0,
    );
    const blueAspect = getGridSpriteAspect(
      spritesAuli,
      AULI_SHEET_ROWS,
      AULI_SHEET_COLS,
      2,
      1,
    );
    const dh = 24;
    const redW = Math.max(8, Math.round(dh * redAspect));
    const blueW = Math.max(8, Math.round(dh * blueAspect));

    ctx.save();
    if (gate.status === 'missed') {
      ctx.globalAlpha = 0.55;
    }
    drawGridSprite(
      ctx,
      spritesAuli,
      AULI_SHEET_ROWS,
      AULI_SHEET_COLS,
      2,
      0,
      Math.round(lx + 2 - redW / 2),
      Math.round(y + 18 - dh),
      redW,
      dh,
    );
    drawGridSprite(
      ctx,
      spritesAuli,
      AULI_SHEET_ROWS,
      AULI_SHEET_COLS,
      2,
      1,
      Math.round(rx - 2 - blueW / 2),
      Math.round(y + 18 - dh),
      blueW,
      dh,
    );
    ctx.restore();
    return;
  }

  const flutter = Math.floor(timeMs / 220) % 2;
  const flagColor =
    gate.status === 'passed'
      ? '#4CC38A'
      : gate.status === 'missed'
        ? '#857E73'
        : '#E0243C';

  // Left Pole & Flag
  ctx.fillStyle = '#B8CDE6';
  ctx.fillRect(lx + 2, y + 16, 6, 3);
  ctx.fillStyle = '#160F1D';
  ctx.fillRect(lx, y, 4, 18);
  ctx.fillStyle = '#EFE9DE';
  ctx.fillRect(lx + 1, y + 1, 2, 16);
  ctx.fillStyle = flagColor;
  ctx.fillRect(lx + 3, y + 1 + flutter, 7, 5);

  // Right Pole & Flag
  ctx.fillStyle = '#B8CDE6';
  ctx.fillRect(rx - 2, y + 16, 6, 3);
  ctx.fillStyle = '#160F1D';
  ctx.fillRect(rx - 4, y, 4, 18);
  ctx.fillStyle = '#EFE9DE';
  ctx.fillRect(rx - 3, y + 1, 2, 16);
  ctx.fillStyle = flagColor;
  ctx.fillRect(rx - 10, y + 1 + (1 - flutter), 7, 5);
}

function drawBoulder(
  ctx: CanvasRenderingContext2D,
  b: BoulderEntity,
  spritesAuli?: HTMLImageElement,
): void {
  const x = Math.round(b.x);
  const y = Math.round(b.y);

  drawSnowShadow(ctx, x + b.width / 2, y + b.height - 1, b.width * 0.5, 3.5);

  if (spritesAuli) {
    const row = b.kind === 'boulder' ? 2 : 3;
    const col = b.kind === 'boulder' ? 3 : 5;
    const aspect = getGridSpriteAspect(
      spritesAuli,
      AULI_SHEET_ROWS,
      AULI_SHEET_COLS,
      row,
      col,
    );
    // Size boulder closely to its 22x16 rock footprint so its visual silhouette matches the collision box
    const dh = b.kind === 'boulder' ? b.height + 1 : b.height + 6;
    const dw = Math.round(dh * aspect);
    drawGridSprite(
      ctx,
      spritesAuli,
      AULI_SHEET_ROWS,
      AULI_SHEET_COLS,
      row,
      col,
      Math.round(x + b.width / 2 - dw / 2),
      Math.round(y + b.height - dh),
      dw,
      dh,
    );
    return;
  }

  if (b.kind === 'boulder') {
    ctx.fillStyle = '#160F1D';
    ctx.fillRect(x + 2, y, b.width - 4, b.height);
    ctx.fillRect(x, y + 3, b.width, b.height - 5);
    ctx.fillStyle = '#6A7385';
    ctx.fillRect(x + 2, y + 2, b.width - 4, b.height - 4);
    // Snow cap on boulder
    ctx.fillStyle = '#F4F8FF';
    ctx.fillRect(x + 3, y + 2, b.width - 7, 5);
  } else {
    // Timber stump with snow crown
    ctx.fillStyle = '#160F1D';
    ctx.fillRect(x + 1, y + 2, b.width - 2, b.height - 2);
    ctx.fillStyle = '#6E4022';
    ctx.fillRect(x + 3, y + 4, b.width - 6, b.height - 5);
    ctx.fillStyle = '#F4F8FF';
    ctx.fillRect(x + 2, y + 2, b.width - 4, 4);
  }
}

function drawTree(
  ctx: CanvasRenderingContext2D,
  tree: TreeEntity,
  spritesAuli?: HTMLImageElement,
): void {
  const x = Math.round(tree.x);
  const y = Math.round(tree.y);
  const isTall = tree.kind === 'deodar';

  drawSnowShadow(
    ctx,
    x + tree.width / 2,
    y + tree.height - 1,
    tree.width * 0.46,
    4,
  );

  if (spritesAuli) {
    const aspect = getGridSpriteAspect(
      spritesAuli,
      AULI_SHEET_ROWS,
      AULI_SHEET_COLS,
      2,
      4,
    );
    const dh = tree.height + 6;
    const dw = Math.max(tree.width, Math.round(dh * aspect));
    drawGridSprite(
      ctx,
      spritesAuli,
      AULI_SHEET_ROWS,
      AULI_SHEET_COLS,
      2,
      4,
      Math.round(x + tree.width / 2 - dw / 2),
      Math.round(y + tree.height - dh),
      dw,
      dh,
    );
    return;
  }

  if (isTall) {
    // Trunk
    ctx.fillStyle = '#5B3D28';
    ctx.fillRect(x + 10, y + 26, 6, 9);
    // Tiered Deodar foliage
    ctx.fillStyle = '#160F1D';
    ctx.fillRect(x + 11, y, 4, 4);
    ctx.fillRect(x + 7, y + 4, 12, 6);
    ctx.fillRect(x + 4, y + 10, 18, 8);
    ctx.fillRect(x + 1, y + 18, 24, 9);

    ctx.fillStyle = DIDA_THEME.pineDark;
    ctx.fillRect(x + 8, y + 5, 10, 5);
    ctx.fillRect(x + 5, y + 11, 16, 6);
    ctx.fillRect(x + 2, y + 19, 22, 7);

    ctx.fillStyle = DIDA_THEME.pineMid;
    ctx.fillRect(x + 9, y + 6, 6, 3);
    ctx.fillRect(x + 6, y + 12, 10, 4);
    ctx.fillRect(x + 4, y + 20, 14, 4);

    // Snow dusting on branches
    ctx.fillStyle = '#F4F8FF';
    ctx.fillRect(x + 11, y + 2, 4, 2);
    ctx.fillRect(x + 7, y + 9, 6, 2);
    ctx.fillRect(x + 14, y + 16, 7, 2);
  } else {
    // Smaller Sapling
    ctx.fillStyle = '#5B3D28';
    ctx.fillRect(x + 8, y + 18, 4, 7);
    ctx.fillStyle = '#160F1D';
    ctx.fillRect(x + 8, y, 4, 4);
    ctx.fillRect(x + 4, y + 4, 12, 7);
    ctx.fillRect(x + 1, y + 11, 18, 8);

    ctx.fillStyle = DIDA_THEME.pineMid;
    ctx.fillRect(x + 5, y + 5, 10, 5);
    ctx.fillRect(x + 2, y + 12, 16, 6);

    ctx.fillStyle = '#F4F8FF';
    ctx.fillRect(x + 8, y + 2, 4, 2);
    ctx.fillRect(x + 4, y + 11, 6, 2);
  }
}

function drawCollectible(
  ctx: CanvasRenderingContext2D,
  item: CollectibleEntity,
  timeMs: number,
  spritesAuli?: HTMLImageElement,
): void {
  const bob = Math.round(Math.sin(timeMs * 0.006 + item.bobPhase) * 2);
  const x = Math.round(item.x);
  const y = Math.round(item.y + bob);

  drawSnowShadow(
    ctx,
    x + item.size / 2,
    Math.round(item.y) + item.size,
    item.size * 0.36,
    2,
  );

  if (spritesAuli) {
    const col = item.kind === 'kafal' ? 2 : 1;
    const aspect = getGridSpriteAspect(
      spritesAuli,
      AULI_SHEET_ROWS,
      AULI_SHEET_COLS,
      3,
      col,
    );
    const dh = item.kind === 'chai' ? 20 : item.size + 6;
    const dw = Math.round(dh * aspect);
    const cx = x + item.size / 2;

    if (item.kind === 'chai') {
      const grad = ctx.createRadialGradient(
        cx,
        y + item.size - 8,
        2,
        cx,
        y + item.size - 8,
        13,
      );
      grad.addColorStop(0, 'rgba(244, 180, 26, 0.34)');
      grad.addColorStop(1, 'rgba(244, 180, 26, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, y + item.size - 8, 13, 0, Math.PI * 2);
      ctx.fill();
    }

    drawGridSprite(
      ctx,
      spritesAuli,
      AULI_SHEET_ROWS,
      AULI_SHEET_COLS,
      3,
      col,
      Math.round(cx - dw / 2),
      Math.round(y + item.size - dh),
      dw,
      dh,
    );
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
    // Hot Pahadi Chai kulhad cup with golden steam
    ctx.fillStyle = 'rgba(244, 180, 26, 0.25)';
    ctx.fillRect(x - 2, y - 2, 18, 18);

    // Animated rising steam pixels
    const steamTick = Math.floor(timeMs / 180) % 2;
    ctx.fillStyle = '#FFF6E5';
    ctx.fillRect(x + 4, y - 4 - steamTick, 2, 2);
    ctx.fillRect(x + 8, y - 5 + steamTick, 2, 2);

    // Kulhad outline & clay body
    ctx.fillStyle = '#160F1D';
    ctx.fillRect(x + 1, y + 1, 12, 12);
    ctx.fillStyle = '#B86B35';
    ctx.fillRect(x + 2, y + 3, 10, 9);
    // Warm chai tea rim
    ctx.fillStyle = '#D88C28';
    ctx.fillRect(x + 2, y + 2, 10, 3);
    ctx.fillStyle = '#F4B41A';
    ctx.fillRect(x + 4, y + 3, 4, 1);
  }
}

function drawSkierDida(
  ctx: CanvasRenderingContext2D,
  state: AuliRenderState,
  spritesAuli?: HTMLImageElement,
): void {
  const shadowScale = Math.max(0.55, 1 - state.jumpHeight / 60);
  const shadowRx = Math.round(13 * shadowScale);
  const shadowX = Math.round(state.didaX + 16);
  const shadowY = Math.round(state.didaY + 39);

  // Ground snow contact shadow
  drawSnowShadow(ctx, shadowX, shadowY, shadowRx, 4);

  // Chai warmth boost: soft radial glow + crisp golden speed-line trails
  if (state.chaiActive) {
    const cx = Math.round(state.didaX + 16);
    const cy = Math.round(state.didaY - state.jumpHeight + 22);
    const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 24);
    glow.addColorStop(0, 'rgba(244, 180, 26, 0.32)');
    glow.addColorStop(0.6, 'rgba(244, 180, 26, 0.12)');
    glow.addColorStop(1, 'rgba(244, 180, 26, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.fill();

    // Upward-streaming golden speed lines trailing behind skis
    const tick = Math.floor(state.timeMs / 65);
    const offsets = [-11, -5, 4, 10];
    for (let i = 0; i < offsets.length; i++) {
      const lx = cx + offsets[i];
      const streamShift = ((tick + i * 3) % 5) * 3;
      const ly = cy - 18 - streamShift;
      ctx.fillStyle = i % 2 === 0 ? '#F4B41A' : '#FFF6E5';
      ctx.fillRect(lx, ly, 2, 8);
      ctx.fillStyle = 'rgba(244, 180, 26, 0.45)';
      ctx.fillRect(lx, ly - 5, 1, 4);
    }
  }

  if (spritesAuli) {
    const charRow = state.character === 'dadi' ? 1 : 0;
    let col = 0; // glide
    let flipX = false;

    if (state.didaState === 'hurt') {
      col = 4; // crash / wipeout
    } else if (state.didaState === 'jump') {
      col = 2; // jump
    } else if (state.chaiActive && state.didaState === 'ski') {
      col = 3; // crouch / tuck during Chai speed boost
    } else if (state.didaState === 'ski-left') {
      col = 1; // carve mirrored left
      flipX = true;
    } else if (state.didaState === 'ski-right') {
      col = 1; // carve right
    }

    const aspect = getGridSpriteAspect(
      spritesAuli,
      AULI_SHEET_ROWS,
      AULI_SHEET_COLS,
      charRow,
      col,
    );
    const dh = 42;
    const dw = Math.round(dh * aspect);
    const dx = Math.round(state.didaX + 16 - dw / 2);
    const dy = Math.round(state.didaY - state.jumpHeight + 40 - dh);

    ctx.save();
    if (state.didaFlash) {
      ctx.globalAlpha = 0.45;
    }
    drawGridSprite(
      ctx,
      spritesAuli,
      AULI_SHEET_ROWS,
      AULI_SHEET_COLS,
      charRow,
      col,
      dx,
      dy,
      dw,
      dh,
      flipX,
    );
    ctx.restore();
    return;
  }

  drawDida(ctx, {
    x: state.didaX,
    y: state.didaY - state.jumpHeight,
    pixelSize: DIDA_PIXEL_SIZE,
    state: state.didaState,
    timeMs: state.timeMs,
    flashWhite: state.didaFlash,
  });
}

function drawSnowLeopard(
  ctx: CanvasRenderingContext2D,
  leopard: SnowLeopardState,
  timeMs: number,
  spritesAuli?: HTMLImageElement,
): void {
  const x = Math.round(leopard.x);
  const y = Math.round(leopard.y);
  const stride = Math.floor(timeMs / 110) % 2;

  drawSnowShadow(ctx, x + 13, y + 23, 12, 3);

  if (spritesAuli) {
    const aspect = getGridSpriteAspect(
      spritesAuli,
      AULI_SHEET_ROWS,
      AULI_SHEET_COLS,
      2,
      5,
    );
    const dh = 32;
    const dw = Math.round(dh * aspect);
    const hop = Math.round(Math.abs(Math.sin(timeMs * 0.012)) * 2);
    const flipX = leopard.targetX < leopard.x;
    drawGridSprite(
      ctx,
      spritesAuli,
      AULI_SHEET_ROWS,
      AULI_SHEET_COLS,
      2,
      5,
      Math.round(x + 13 - dw / 2),
      Math.round(y + 24 - dh - hop),
      dw,
      dh,
      flipX,
    );
    return;
  }

  // Fallback torso & tail
  ctx.fillStyle = '#160F1D';
  ctx.fillRect(x + 10 + (stride ? -2 : 2), y - 6, 4, 8);
  ctx.fillStyle = '#CFD9E6';
  ctx.fillRect(x + 11 + (stride ? -2 : 2), y - 5, 2, 6);

  // Torso & head facing downhill
  ctx.fillStyle = '#160F1D';
  ctx.fillRect(x + 4, y + 2, 18, 16);
  ctx.fillRect(x + 6, y + 14, 14, 8);

  // Pale snow-grey fur
  ctx.fillStyle = '#DCE4EE';
  ctx.fillRect(x + 6, y + 4, 14, 13);
  ctx.fillRect(x + 8, y + 15, 10, 6);

  // Dark rosettes / spots
  ctx.fillStyle = '#4B5568';
  ctx.fillRect(x + 8, y + 6, 3, 3);
  ctx.fillRect(x + 15, y + 8, 3, 3);
  ctx.fillRect(x + 10, y + 11, 3, 3);

  // Ears & amber eyes
  ctx.fillStyle = '#4B5568';
  ctx.fillRect(x + 6, y + 13, 3, 3);
  ctx.fillRect(x + 17, y + 13, 3, 3);
  ctx.fillStyle = '#F4B41A';
  ctx.fillRect(x + 9, y + 17, 2, 2);
  ctx.fillRect(x + 15, y + 17, 2, 2);

  // Bounding front paws
  ctx.fillStyle = '#160F1D';
  ctx.fillRect(x + 4, y + 19 + stride * 2, 5, 4);
  ctx.fillRect(x + 17, y + 21 - stride * 2, 5, 4);
}
