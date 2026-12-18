import {
  DIDA_GRID_HEIGHT,
  DIDA_GRID_WIDTH,
  type DidaAnimState,
  drawDida,
} from '../../shared/dida/sprite';
import {
  HUD_HEIGHT,
  LOGICAL_WIDTH,
  MAX_CROP_HEARTS,
  RAGE_MAX,
  TERRACE_COUNT,
  getSceneLayout,
  type SceneLayout,
} from './constants';
import {
  drawCropPatch,
  drawDanda,
  drawInvader,
  drawPebble,
  drawPuistaWall,
  drawSkyAndPeaks,
  drawSpinningChappal,
  drawTerraceRow,
} from './sprites';
import type {
  CropPatch,
  FloatingText,
  Invader,
  Particle,
  Projectile,
  ShoutBubble,
} from './types';

export interface KhetBachaRenderState {
  timeMs: number;
  logicalHeight: number;
  score: number;
  wave: number;
  cropHearts: number;
  rage: number;
  didaX: number;
  didaFlipX: boolean;
  didaState: DidaAnimState;
  didaFlash: boolean;
  dandaSwingTimer: number;
  crops: CropPatch[];
  invaders: Invader[];
  projectiles: Projectile[];
  shouts: ShoutBubble[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  shakeX: number;
  shakeY: number;
  waveBannerTimer: number;
  waveBannerText: string;
  chappalHighlightRow: number | null;
  aimRow: number;
  showAimCursor: boolean;
  isIdlePrompt: boolean;
}

export function renderKhetBacha(
  ctx: CanvasRenderingContext2D,
  state: KhetBachaRenderState,
): void {
  const layout = getSceneLayout(state.logicalHeight);

  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, LOGICAL_WIDTH, layout.logicalHeight);
  ctx.save();
  ctx.translate(Math.round(state.shakeX), Math.round(state.shakeY));

  // 1. Sky -> Snow-capped Peaks -> Layered Deodar Pines -> Foothills
  drawSkyAndPeaks(ctx, layout, state.timeMs);

  // 2. Stepped Irregular Garhwali Dry-Stone Puista Wall
  drawPuistaWall(ctx, layout);

  // 3. Chunky Dida on the stone wall with subtle idle breathing & wooden danda
  const didaW = DIDA_GRID_WIDTH * layout.didaPixelSize;
  const didaH = DIDA_GRID_HEIGHT * layout.didaPixelSize;
  const idleBob =
    state.didaState === 'idle' ? Math.round(Math.sin(state.timeMs * 0.004) * 1) : 0;
  const didaDrawX = Math.round(state.didaX - didaW / 2);
  const didaDrawY = Math.round(layout.wallTopY - didaH + idleBob);

  ctx.fillStyle = 'rgba(22, 15, 29, 0.35)';
  ctx.fillRect(didaDrawX + 6, layout.wallTopY - 2, didaW - 12, 3);

  drawDida(ctx, {
    x: didaDrawX,
    y: didaDrawY,
    pixelSize: layout.didaPixelSize,
    state: state.didaState,
    timeMs: state.timeMs,
    flipX: state.didaFlipX,
    flashWhite: state.didaFlash,
  });

  drawDanda(
    ctx,
    state.didaX,
    didaDrawY,
    layout.didaPixelSize,
    state.didaFlipX,
    state.dandaSwingTimer,
  );

  // 4. 4 Horizontal Terraced Khet Rows (back-to-front row depth)
  for (let r = 0; r < TERRACE_COUNT; r++) {
    const rowLayout = layout.rows[r];
    drawTerraceRow(ctx, rowLayout, state.chappalHighlightRow === r);

    for (const crop of state.crops) {
      if (crop.row === r) {
        drawCropPatch(ctx, crop, rowLayout, state.timeMs);
      }
    }

    if (state.showAimCursor && state.aimRow === r) {
      const cx = Math.round(state.didaX);
      const cy = rowLayout.groundY - 8;
      ctx.strokeStyle = '#EFE9DE';
      ctx.lineWidth = 1;
      ctx.strokeRect(cx - 10, cy - 10, 20, 20);
    }

    for (const inv of state.invaders) {
      const renderRow =
        inv.behavior === 'hop' ? Math.max(inv.fromRow, inv.toRow) : inv.row;
      if (renderRow === r) {
        drawInvader(ctx, inv, layout, state.timeMs);
      }
    }
  }

  // 5. Projectiles (Pebbles & Flying Plastic Chappal)
  for (const proj of state.projectiles) {
    if (proj.kind === 'pebble') {
      drawPebble(ctx, proj.x, proj.y);
    } else {
      drawSpinningChappal(ctx, proj.x, proj.y, proj.rotation);
    }
  }

  // 6. Shout Bubbles above Dida
  for (const shout of state.shouts) {
    drawShoutBubble(ctx, shout);
  }

  // 7. Particles & Floating Score / Kafal Popups
  for (const p of state.particles) {
    const px = Math.round(p.x);
    const py = Math.round(p.y);
    ctx.fillStyle = p.color;
    if (p.kind === 'star') {
      ctx.fillRect(px - 3, py, 7, 1);
      ctx.fillRect(px, py - 3, 1, 7);
    } else {
      ctx.fillRect(px, py, p.size, p.size);
    }
  }

  for (const ft of state.floatingTexts) {
    ctx.font = '7px "Press Start 2P", monospace';
    ctx.fillStyle = '#160F1D';
    ctx.fillText(ft.text, Math.round(ft.x) + 1, Math.round(ft.y) + 1);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
  }

  // 8. Bottom Action Bar with Quiet Chrome & Single Marigold Action
  drawBottomActionBar(ctx, layout, state);

  // 9. Top Recessed Timber-Slate Header HUD
  drawTopHud(ctx, state);

  // 10. Wave Banner or Idle Prompt
  if (state.isIdlePrompt) {
    drawIdleBanner(ctx, layout);
  } else if (state.waveBannerTimer > 0 && state.waveBannerText) {
    drawWaveBanner(ctx, layout, state.waveBannerText);
  }

  ctx.restore();
}

function drawTextShadow(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  align: CanvasTextAlign = 'left',
): void {
  ctx.textAlign = align;
  ctx.fillStyle = '#101214';
  ctx.fillText(text, x + 1, y + 1);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.textAlign = 'left';
}

function drawTopHud(
  ctx: CanvasRenderingContext2D,
  state: KhetBachaRenderState,
): void {
  // Quiet dark-slate header surface with subtle bevel & hairline
  ctx.fillStyle = '#1B1E23';
  ctx.fillRect(0, 0, LOGICAL_WIDTH, HUD_HEIGHT);

  ctx.fillStyle = 'rgba(239, 233, 222, 0.10)';
  ctx.fillRect(0, 0, LOGICAL_WIDTH, 1);
  ctx.fillStyle = '#101214';
  ctx.fillRect(0, HUD_HEIGHT - 1, LOGICAL_WIDTH, 1);

  // Subtle horizontal divider on 4px grid (y = 20)
  ctx.fillStyle = 'rgba(239, 233, 222, 0.08)';
  ctx.fillRect(8, 20, LOGICAL_WIDTH - 16, 1);

  // Row 1: Khet Bacha | Score | Wave (sentence case, plain tabular score)
  ctx.font = '7px "Press Start 2P", monospace';
  drawTextShadow(ctx, 'Khet Bacha', 8, 14, '#EFE9DE', 'left');
  drawTextShadow(
    ctx,
    `Score ${state.score.toLocaleString()}`,
    Math.round(LOGICAL_WIDTH / 2) + 12,
    14,
    '#ABA396',
    'center',
  );
  drawTextShadow(ctx, `Wave ${state.wave}`, LOGICAL_WIDTH - 8, 14, '#ABA396', 'right');

  // Row 2 Left: 5 Crop Hearts
  ctx.font = '6px "Press Start 2P", monospace';
  drawTextShadow(ctx, 'Crops', 8, 33, '#857E73', 'left');

  for (let i = 0; i < MAX_CROP_HEARTS; i++) {
    drawPixelHeart(ctx, 48 + i * 12, 25, i < state.cropHearts);
  }

  // Row 2 Right: Chappal Rage Meter
  const rageRatio = Math.min(1, Math.max(0, state.rage / RAGE_MAX));
  const rageReady = state.rage >= RAGE_MAX;
  const barW = 84;
  const barH = 8;
  const barX = LOGICAL_WIDTH - barW - 8;
  const barY = 26;

  ctx.font = '6px "Press Start 2P", monospace';
  drawTextShadow(
    ctx,
    rageReady ? 'Ready' : `Rage ${Math.floor(state.rage)}%`,
    barX - 8,
    33,
    rageReady ? '#D97706' : '#857E73',
    'right',
  );

  // Recessed meter frame
  ctx.fillStyle = '#121316';
  ctx.fillRect(barX, barY, barW, barH);
  ctx.fillStyle = 'rgba(239, 233, 222, 0.12)';
  ctx.fillRect(barX, barY, barW, 1);
  ctx.fillRect(barX, barY + barH - 1, barW, 1);

  if (rageRatio > 0) {
    const fillW = Math.max(2, Math.round((barW - 2) * rageRatio));
    ctx.fillStyle = rageReady ? '#F4B41A' : '#D97706';
    ctx.fillRect(barX + 1, barY + 1, fillW, barH - 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.20)';
    ctx.fillRect(barX + 1, barY + 1, fillW, 1);
  }
}

function drawPixelHeart(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  full: boolean,
): void {
  const main = full ? '#C83E4D' : '#2A2F37';
  const shine = full ? '#E87A86' : '#3A404B';
  const outline = '#101214';

  ctx.fillStyle = outline;
  ctx.fillRect(x + 1, y, 3, 1);
  ctx.fillRect(x + 5, y, 3, 1);
  ctx.fillRect(x, y + 1, 9, 3);
  ctx.fillRect(x + 1, y + 4, 7, 1);
  ctx.fillRect(x + 2, y + 5, 5, 1);
  ctx.fillRect(x + 3, y + 6, 3, 1);
  ctx.fillRect(x + 4, y + 7, 1, 1);

  ctx.fillStyle = main;
  ctx.fillRect(x + 1, y + 1, 3, 2);
  ctx.fillRect(x + 5, y + 1, 3, 2);
  ctx.fillRect(x + 1, y + 2, 7, 2);
  ctx.fillRect(x + 2, y + 4, 5, 1);
  ctx.fillRect(x + 3, y + 5, 3, 1);
  ctx.fillRect(x + 4, y + 6, 1, 1);

  ctx.fillStyle = shine;
  ctx.fillRect(x + 2, y + 1, 1, 2);
}

function drawBottomActionBar(
  ctx: CanvasRenderingContext2D,
  layout: SceneLayout,
  state: KhetBachaRenderState,
): void {
  const { bottomBarY, bottomBarHeight, chappalButton } = layout;

  // Quiet warm-charcoal bottom bar
  ctx.fillStyle = '#161513';
  ctx.fillRect(0, bottomBarY, LOGICAL_WIDTH, bottomBarHeight);
  ctx.fillStyle = 'rgba(239, 233, 222, 0.10)';
  ctx.fillRect(0, bottomBarY, LOGICAL_WIDTH, 1);

  const ready = state.rage >= RAGE_MAX;
  const btn = chappalButton;

  // Crisp button frame (no colored outer glow, no pulsing loop)
  ctx.fillStyle = '#101214';
  ctx.fillRect(btn.x, btn.y, btn.w, btn.h);

  if (ready) {
    ctx.fillStyle = '#D97706';
    ctx.fillRect(btn.x + 1, btn.y + 1, btn.w - 2, btn.h - 2);
    // Subtle 1px top highlight inside the accent button
    ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.fillRect(btn.x + 1, btn.y + 1, btn.w - 2, 2);
    ctx.fillStyle = '#92400E';
    ctx.fillRect(btn.x + 1, btn.y + btn.h - 3, btn.w - 2, 2);
  } else {
    ctx.fillStyle = '#24211D';
    ctx.fillRect(btn.x + 1, btn.y + 1, btn.w - 2, btn.h - 2);
    ctx.fillStyle = 'rgba(239, 233, 222, 0.08)';
    ctx.fillRect(btn.x + 1, btn.y + 1, btn.w - 2, 1);

    const fillW = Math.round(((btn.w - 2) * Math.min(100, state.rage)) / RAGE_MAX);
    if (fillW > 0) {
      ctx.fillStyle = '#78350F';
      ctx.fillRect(btn.x + 1, btn.y + btn.h - 4, fillW, 3);
    }
  }

  // Mini Chappal pixel icon inside button
  const iconX = btn.x + 16;
  const iconY = btn.y + Math.round((btn.h - 8) / 2);
  ctx.fillStyle = '#101214';
  ctx.fillRect(iconX - 1, iconY, 14, 8);
  ctx.fillStyle = '#EFE9DE';
  ctx.fillRect(iconX, iconY + 1, 12, 6);
  ctx.fillStyle = ready ? '#1D4ED8' : '#52525B';
  ctx.fillRect(iconX + 3, iconY + 1, 6, 6);
  ctx.fillStyle = '#EFE9DE';
  ctx.fillRect(iconX + 4, iconY + 3, 2, 2);

  // Label in sentence case with strong contrast
  ctx.font = '8px "Press Start 2P", monospace';
  if (ready) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#160F1D';
    ctx.fillText('Throw chappal', btn.x + Math.round(btn.w / 2) + 8, btn.y + 20);
    ctx.textAlign = 'left';
  } else {
    drawTextShadow(
      ctx,
      `Chappal ${Math.floor(state.rage)}%`,
      btn.x + Math.round(btn.w / 2) + 8,
      btn.y + 20,
      '#ABA396',
      'center',
    );
  }
}

function drawShoutBubble(
  ctx: CanvasRenderingContext2D,
  shout: ShoutBubble,
): void {
  ctx.font = '6px "Press Start 2P", monospace';
  const textW = ctx.measureText(shout.text).width;
  const padX = 6;
  const w = Math.max(28, Math.round(textW + padX * 2));
  const h = 14;
  const bx = Math.round(shout.x - w / 2);
  const by = Math.max(HUD_HEIGHT + 4, Math.round(shout.y - h));

  ctx.fillStyle = '#160F1D';
  ctx.fillRect(bx - 1, by - 1, w + 2, h + 2);
  ctx.fillStyle = '#EFE9DE';
  ctx.fillRect(bx, by, w, h);
  ctx.fillStyle = shout.accentColor;
  ctx.fillRect(bx, by + h - 2, w, 2);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#160F1D';
  ctx.fillText(shout.text, Math.round(shout.x), by + 10);
  ctx.textAlign = 'left';
}

function drawWaveBanner(
  ctx: CanvasRenderingContext2D,
  layout: SceneLayout,
  text: string,
): void {
  const cy = Math.round((layout.terracesTopY + layout.terracesBottomY) * 0.44);
  const w = 232;
  const h = 28;
  const x = Math.round((LOGICAL_WIDTH - w) / 2);
  const y = cy - Math.round(h / 2);

  ctx.fillStyle = 'rgba(22, 21, 19, 0.92)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(239, 233, 222, 0.22)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

  ctx.font = '7px "Press Start 2P", monospace';
  drawTextShadow(ctx, text, LOGICAL_WIDTH / 2, y + 18, '#EFE9DE', 'center');
}

function drawIdleBanner(
  ctx: CanvasRenderingContext2D,
  layout: SceneLayout,
): void {
  const bannerY = Math.round((layout.terracesTopY + layout.terracesBottomY) * 0.46) - 32;
  const w = LOGICAL_WIDTH - 48;
  const x = 24;

  ctx.fillStyle = 'rgba(22, 21, 19, 0.94)';
  ctx.fillRect(x, bannerY, w, 64);
  ctx.strokeStyle = 'rgba(239, 233, 222, 0.20)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, bannerY + 0.5, w - 1, 63);

  ctx.font = '10px "Press Start 2P", monospace';
  drawTextShadow(ctx, 'Khet Bacha', LOGICAL_WIDTH / 2, bannerY + 26, '#EFE9DE', 'center');

  ctx.font = '6px "Press Start 2P", monospace';
  drawTextShadow(
    ctx,
    'Tap any invader to defend the crops',
    LOGICAL_WIDTH / 2,
    bannerY + 46,
    '#ABA396',
    'center',
  );
}
