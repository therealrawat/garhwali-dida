import { DIDA_THEME } from '../../shared/dida/theme';
import { type DidaAnimState, drawDida } from '../../shared/dida/sprite';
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

export interface AuliRenderState {
  timeMs: number;
  logicalHeight: number;
  scrollDistancePx: number;
  didaX: number;
  didaY: number;
  jumpHeight: number;
  didaState: DidaAnimState;
  didaFlash: boolean;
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

  // 1. Crisp Snowy Auli Meadow Slope
  ctx.fillStyle = '#F0F6FC';
  ctx.fillRect(0, 0, LOGICAL_WIDTH, logicalHeight);

  // Subtle side tree-line snowbank tint
  ctx.fillStyle = '#E4EEF9';
  ctx.fillRect(0, 0, 10, logicalHeight);
  ctx.fillRect(LOGICAL_WIDTH - 10, 0, 10, logicalHeight);

  // 2. Topographic Pale-Blue Snow Contour Lines scrolling upward
  drawSlopeContours(ctx, scrollDistancePx, logicalHeight);

  // 3. Start Prayer Flags Banner (scrolls upward away from start)
  const startBannerY = Math.max(12, state.didaY - 30) - scrollDistancePx;
  if (startBannerY > -40) {
    drawStartPrayerFlags(ctx, startBannerY, state.timeMs);
  }

  // 4. Twin Ski Tracks left in the snow behind Dida
  drawSkiTracks(ctx, state.tracks);

  // 5. Wooden Jump Ramps (underneath Dida & trees)
  for (const ramp of state.ramps) {
    drawRamp(ctx, ramp);
  }

  // 6. Slalom Gate Lines & Poles
  for (const gate of state.gates) {
    drawSlalomGate(ctx, gate, state.timeMs);
  }

  // 7. Collectibles (Wild Kafals & Steaming Pahadi Chai)
  for (const item of state.collectibles) {
    if (!item.collected) {
      drawCollectible(ctx, item, state.timeMs);
    }
  }

  // 8. Snowy Boulders & Stumps
  for (const b of state.boulders) {
    drawBoulder(ctx, b);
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
      drawTree(ctx, item.tree);
    } else if (item.kind === 'dida') {
      drawSkierDida(ctx, state);
    } else {
      drawSnowLeopard(ctx, state.leopard, state.timeMs);
    }
  }

  // 10. Snow Spray & Burst Particles
  for (const p of state.particles) {
    ctx.fillStyle = p.color;
    ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
  }

  // 11. Ambient Falling Snowflakes
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  for (const flake of state.snowFlakes) {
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

function drawSlopeContours(
  ctx: CanvasRenderingContext2D,
  scrollDistancePx: number,
  logicalHeight: number,
): void {
  const tileH = 96;
  const shift = Math.floor(scrollDistancePx) % tileH;

  for (let y = -shift; y < logicalHeight + tileH; y += tileH) {
    ctx.fillStyle = '#E1ECF8';
    ctx.fillRect(24, y + 18, 92, 2);
    ctx.fillRect(108, y + 20, 44, 2);
    ctx.fillRect(236, y + 58, 112, 2);

    ctx.fillStyle = '#D4E3F5';
    ctx.fillRect(62, y + 66, 74, 2);
    ctx.fillRect(180, y + 28, 60, 2);
  }
}

function drawStartPrayerFlags(
  ctx: CanvasRenderingContext2D,
  y: number,
  timeMs: number,
): void {
  // Timber start posts
  ctx.fillStyle = DIDA_THEME.deodarWood;
  ctx.fillRect(46, y, 5, 24);
  ctx.fillRect(LOGICAL_WIDTH - 51, y, 5, 24);
  // Overhead cord
  ctx.fillStyle = '#4B5568';
  ctx.fillRect(51, y + 3, LOGICAL_WIDTH - 102, 2);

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

function drawRamp(ctx: CanvasRenderingContext2D, ramp: RampEntity): void {
  const x = Math.round(ramp.x);
  const y = Math.round(ramp.y);

  // Cast shadow below ramp lip
  ctx.fillStyle = '#B8CDE6';
  ctx.fillRect(x + 2, y + ramp.height, ramp.width - 2, 4);

  // Timber deck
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
): void {
  const lx = Math.round(gate.x);
  const rx = Math.round(gate.x + gate.gapWidth);
  const y = Math.round(gate.y);

  // Subtle snow line across gate opening
  ctx.fillStyle =
    gate.status === 'passed'
      ? 'rgba(76, 195, 138, 0.32)'
      : 'rgba(158, 42, 43, 0.2)';
  ctx.fillRect(lx + 4, y + 14, gate.gapWidth - 8, 3);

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

function drawBoulder(ctx: CanvasRenderingContext2D, b: BoulderEntity): void {
  const x = Math.round(b.x);
  const y = Math.round(b.y);

  // Snow shadow
  ctx.fillStyle = '#B8CDE6';
  ctx.fillRect(x + 2, y + b.height - 2, b.width - 2, 4);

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

function drawTree(ctx: CanvasRenderingContext2D, tree: TreeEntity): void {
  const x = Math.round(tree.x);
  const y = Math.round(tree.y);
  const isTall = tree.kind === 'deodar';

  // Crisp angled snow shadow
  ctx.fillStyle = '#B8CDE6';
  ctx.fillRect(x + 4, y + tree.height - 3, tree.width - 2, 5);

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
): void {
  const shadowScale = Math.max(0.55, 1 - state.jumpHeight / 60);
  const shadowW = Math.round(22 * shadowScale);
  const shadowX = Math.round(state.didaX + 16 - shadowW / 2);
  const shadowY = Math.round(state.didaY + 37);

  // Ground snow shadow
  ctx.fillStyle = 'rgba(130, 158, 194, 0.55)';
  ctx.fillRect(shadowX, shadowY, shadowW, 4);

  // Chai warmth boost subtle golden aura
  if (state.chaiActive) {
    const pulse = Math.floor(state.timeMs / 120) % 2;
    ctx.fillStyle = 'rgba(244, 180, 26, 0.28)';
    ctx.fillRect(
      Math.round(state.didaX - 2 - pulse),
      Math.round(state.didaY - state.jumpHeight + 2),
      36 + pulse * 2,
      36,
    );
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
): void {
  const x = Math.round(leopard.x);
  const y = Math.round(leopard.y);
  const stride = Math.floor(timeMs / 110) % 2;

  // Snow shadow
  ctx.fillStyle = 'rgba(130, 158, 194, 0.5)';
  ctx.fillRect(x + 2, y + 22, 22, 4);

  // Long spotted tail trailing behind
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
