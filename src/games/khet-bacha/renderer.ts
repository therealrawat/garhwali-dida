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

  // 3. Chunky Dida on the stone wall with idle breathing bob & wooden danda
  const didaW = DIDA_GRID_WIDTH * layout.didaPixelSize;
  const didaH = DIDA_GRID_HEIGHT * layout.didaPixelSize;
  const idleBob =
    state.didaState === 'idle' ? Math.round(Math.sin(state.timeMs * 0.0045) * 1) : 0;
  const didaDrawX = Math.round(state.didaX - didaW / 2);
  const didaDrawY = Math.round(layout.wallTopY - didaH + idleBob);

  // Ground shadow under Dida's boots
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
  const munchedPatchIds = new Set<number>();
  for (const inv of state.invaders) {
    if (inv.behavior === 'munch' && inv.targetPatchId !== null) {
      munchedPatchIds.add(inv.targetPatchId);
    }
  }

  for (let r = 0; r < TERRACE_COUNT; r++) {
    const rowLayout = layout.rows[r];
    drawTerraceRow(ctx, rowLayout, state.chappalHighlightRow === r);

    // Dense overlapping crops on this row
    for (const crop of state.crops) {
      if (crop.row === r) {
        drawCropPatch(
          ctx,
          crop,
          rowLayout,
          state.timeMs,
          munchedPatchIds.has(crop.id),
        );
      }
    }

    // Keyboard aim cursor on aimed row
    if (state.showAimCursor && state.aimRow === r) {
      const cx = Math.round(state.didaX);
      const cy = rowLayout.groundY - 8;
      ctx.strokeStyle = '#F4B41A';
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - 10, cy - 10, 20, 20);
    }

    // Invaders currently on this row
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

  // 6. Shout Bubbles above Dida ("HAT!", "AEE!", "LO CHAPPAL!")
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
    ctx.font = 'bold 7px "Press Start 2P", monospace';
    ctx.fillStyle = '#160F1D';
    ctx.fillText(ft.text, Math.round(ft.x) + 1, Math.round(ft.y) + 1);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
  }

  // 8. Bottom Action Bar with Bold Centered Chappal Button
  drawBottomActionBar(ctx, layout, state);

  // 9. Top Beveled Slate-Blue SNES Header HUD
  drawTopHud(ctx, state);

  // 10. Wave Banner or Idle Prompt
  if (state.isIdlePrompt) {
    drawIdleBanner(ctx, layout, state.timeMs);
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
  ctx.fillStyle = '#0B1120';
  ctx.fillText(text, x + 1, y + 1);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.textAlign = 'left';
}

function drawTopHud(
  ctx: CanvasRenderingContext2D,
  state: KhetBachaRenderState,
): void {
  // Beveled slate-blue SNES panel
  ctx.fillStyle = '#1E2D42';
  ctx.fillRect(0, 0, LOGICAL_WIDTH, HUD_HEIGHT);

  // Outer highlight & shadow bevels
  ctx.fillStyle = '#4A668A';
  ctx.fillRect(0, 0, LOGICAL_WIDTH, 2);
  ctx.fillRect(0, 0, 2, HUD_HEIGHT);
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, HUD_HEIGHT - 2, LOGICAL_WIDTH, 2);
  ctx.fillRect(LOGICAL_WIDTH - 2, 0, 2, HUD_HEIGHT);

  // Inner divider seam
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(4, 19, LOGICAL_WIDTH - 8, 1);
  ctx.fillStyle = '#344B68';
  ctx.fillRect(4, 20, LOGICAL_WIDTH - 8, 1);

  // Row 1: KHET BACHA | SCORE | WAVE
  ctx.font = 'bold 7px "Press Start 2P", monospace';
  drawTextShadow(ctx, 'KHET BACHA', 8, 14, '#F4B41A', 'left');
  drawTextShadow(
    ctx,
    `SCORE ${String(state.score).padStart(5, '0')}`,
    Math.round(LOGICAL_WIDTH / 2) + 14,
    14,
    '#EFE9DE',
    'center',
  );
  drawTextShadow(ctx, `W${state.wave}`, LOGICAL_WIDTH - 8, 14, '#86EFAC', 'right');

  // Row 2 Left: 5 Crop Hearts
  ctx.font = 'bold 6px "Press Start 2P", monospace';
  drawTextShadow(ctx, 'CROPS', 8, 33, '#CBD5E1', 'left');

  for (let i = 0; i < MAX_CROP_HEARTS; i++) {
    drawPixelHeart(ctx, 48 + i * 12, 24, i < state.cropHearts);
  }

  // Row 2 Right: Chappal Rage Meter
  const rageRatio = Math.min(1, Math.max(0, state.rage / RAGE_MAX));
  const rageReady = state.rage >= RAGE_MAX;
  const barW = 84;
  const barH = 10;
  const barX = LOGICAL_WIDTH - barW - 8;
  const barY = 24;

  ctx.font = 'bold 6px "Press Start 2P", monospace';
  drawTextShadow(
    ctx,
    'RAGE',
    barX - 5,
    33,
    rageReady ? '#F4B41A' : '#CBD5E1',
    'right',
  );

  // Recessed meter frame
  ctx.fillStyle = '#0B1120';
  ctx.fillRect(barX, barY, barW, barH);
  ctx.fillStyle = '#475569';
  ctx.fillRect(barX + 1, barY + 1, barW - 2, barH - 2);
  ctx.fillStyle = '#162131';
  ctx.fillRect(barX + 2, barY + 2, barW - 4, barH - 4);

  if (rageRatio > 0) {
    const fillW = Math.max(2, Math.round((barW - 4) * rageRatio));
    const pulse = rageReady && Math.floor(state.timeMs / 130) % 2 === 0;
    ctx.fillStyle = pulse ? '#FEF08A' : rageReady ? '#F4B41A' : '#D97706';
    ctx.fillRect(barX + 2, barY + 2, fillW, barH - 4);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.fillRect(barX + 2, barY + 2, fillW, 2);
  }

  ctx.font = 'bold 5px "Press Start 2P", monospace';
  drawTextShadow(
    ctx,
    rageReady ? 'READY!' : `${Math.floor(state.rage)}%`,
    barX + Math.round(barW / 2),
    barY + 8,
    rageReady ? '#FDE68A' : '#F8FAFC',
    'center',
  );
}

function drawPixelHeart(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  full: boolean,
): void {
  const main = full ? '#E0243C' : '#334155';
  const shine = full ? '#FF8596' : '#475569';
  const outline = '#0B1120';

  // Drop shadow
  ctx.fillStyle = 'rgba(11, 17, 32, 0.65)';
  ctx.fillRect(x + 2, y + 7, 5, 2);

  // Heart outline (9x8)
  ctx.fillStyle = outline;
  ctx.fillRect(x + 1, y, 3, 1);
  ctx.fillRect(x + 5, y, 3, 1);
  ctx.fillRect(x, y + 1, 9, 3);
  ctx.fillRect(x + 1, y + 4, 7, 1);
  ctx.fillRect(x + 2, y + 5, 5, 1);
  ctx.fillRect(x + 3, y + 6, 3, 1);
  ctx.fillRect(x + 4, y + 7, 1, 1);

  // Heart body
  ctx.fillStyle = main;
  ctx.fillRect(x + 1, y + 1, 3, 2);
  ctx.fillRect(x + 5, y + 1, 3, 2);
  ctx.fillRect(x + 1, y + 2, 7, 2);
  ctx.fillRect(x + 2, y + 4, 5, 1);
  ctx.fillRect(x + 3, y + 5, 3, 1);
  ctx.fillRect(x + 4, y + 6, 1, 1);

  // Specular highlight
  ctx.fillStyle = shine;
  ctx.fillRect(x + 2, y + 1, 1, 2);
}

function drawBottomActionBar(
  ctx: CanvasRenderingContext2D,
  layout: SceneLayout,
  state: KhetBachaRenderState,
): void {
  const { bottomBarY, bottomBarHeight, chappalButton } = layout;

  // Dark beveled timber/slate bar
  ctx.fillStyle = '#181512';
  ctx.fillRect(0, bottomBarY, LOGICAL_WIDTH, bottomBarHeight);
  ctx.fillStyle = '#474038';
  ctx.fillRect(0, bottomBarY, LOGICAL_WIDTH, 2);
  ctx.fillStyle = '#2B2621';
  ctx.fillRect(0, bottomBarY + 2, LOGICAL_WIDTH, 2);

  const ready = state.rage >= RAGE_MAX;
  const pulse = ready && Math.floor(state.timeMs / 160) % 2 === 0;
  const btn = chappalButton;

  if (ready) {
    // Warm marigold/gold glow halo around centered button
    ctx.fillStyle = pulse ? 'rgba(244, 180, 26, 0.58)' : 'rgba(217, 119, 6, 0.42)';
    ctx.fillRect(btn.x - 3, btn.y - 3, btn.w + 6, btn.h + 6);
  }

  // Button frame
  ctx.fillStyle = '#0B1120';
  ctx.fillRect(btn.x, btn.y, btn.w, btn.h);

  if (ready) {
    ctx.fillStyle = pulse ? '#F4B41A' : '#D97706';
    ctx.fillRect(btn.x + 2, btn.y + 2, btn.w - 4, btn.h - 4);
    ctx.fillStyle = '#FEF3C7';
    ctx.fillRect(btn.x + 2, btn.y + 2, btn.w - 4, 3);
    ctx.fillStyle = '#92400E';
    ctx.fillRect(btn.x + 2, btn.y + btn.h - 5, btn.w - 4, 3);
  } else {
    ctx.fillStyle = '#272420';
    ctx.fillRect(btn.x + 2, btn.y + 2, btn.w - 4, btn.h - 4);
    const fillW = Math.round(((btn.w - 4) * Math.min(100, state.rage)) / RAGE_MAX);
    if (fillW > 0) {
      ctx.fillStyle = '#78350F';
      ctx.fillRect(btn.x + 2, btn.y + 2, fillW, btn.h - 4);
      ctx.fillStyle = '#B45309';
      ctx.fillRect(btn.x + 2, btn.y + 2, fillW, 3);
    }
  }

  // Mini Chappal pixel icon inside button
  const iconX = btn.x + 14;
  const iconY = btn.y + Math.round((btn.h - 8) / 2);
  ctx.fillStyle = '#0B1120';
  ctx.fillRect(iconX - 1, iconY, 14, 8);
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(iconX, iconY + 1, 12, 6);
  ctx.fillStyle = '#2563EB';
  ctx.fillRect(iconX + 3, iconY + 1, 6, 6);
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(iconX + 4, iconY + 3, 2, 2);

  // Bold centered label
  ctx.font = 'bold 8px "Press Start 2P", monospace';
  if (ready) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FEF3C7';
    ctx.fillText('CHAPPAL READY!', btn.x + Math.round(btn.w / 2) + 8, btn.y + 21);
    ctx.fillStyle = '#160F1D';
    ctx.fillText('CHAPPAL READY!', btn.x + Math.round(btn.w / 2) + 8, btn.y + 20);
    ctx.textAlign = 'left';
  } else {
    drawTextShadow(
      ctx,
      `CHAPPAL ${Math.floor(state.rage)}%`,
      btn.x + Math.round(btn.w / 2) + 8,
      btn.y + 20,
      '#D6CFC2',
      'center',
    );
  }
}

function drawShoutBubble(
  ctx: CanvasRenderingContext2D,
  shout: ShoutBubble,
): void {
  ctx.font = 'bold 6px "Press Start 2P", monospace';
  const textW = ctx.measureText(shout.text).width;
  const padX = 5;
  const w = Math.max(28, Math.round(textW + padX * 2));
  const h = 14;
  const bx = Math.round(shout.x - w / 2);
  const by = Math.max(HUD_HEIGHT + 4, Math.round(shout.y - h));

  ctx.fillStyle = '#160F1D';
  ctx.fillRect(bx - 1, by - 1, w + 2, h + 2);
  ctx.fillStyle = '#FFF6E5';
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
  const w = 236;
  const h = 30;
  const x = Math.round((LOGICAL_WIDTH - w) / 2);
  const y = cy - Math.round(h / 2);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#F4B41A';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);

  ctx.font = 'bold 8px "Press Start 2P", monospace';
  drawTextShadow(ctx, text, LOGICAL_WIDTH / 2, y + 19, '#F4B41A', 'center');
}

function drawIdleBanner(
  ctx: CanvasRenderingContext2D,
  layout: SceneLayout,
  timeMs: number,
): void {
  const pulse = Math.floor(timeMs / 420) % 2 === 0;
  const bannerY = Math.round((layout.terracesTopY + layout.terracesBottomY) * 0.46) - 32;
  const w = LOGICAL_WIDTH - 48;
  const x = 24;

  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.fillRect(x, bannerY, w, 64);
  ctx.strokeStyle = '#4A7C59';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, bannerY + 1, w - 2, 62);
  ctx.strokeStyle = '#F4B41A';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 4, bannerY + 4, w - 8, 56);

  ctx.font = 'bold 11px "Press Start 2P", monospace';
  drawTextShadow(ctx, 'KHET BACHA', LOGICAL_WIDTH / 2, bannerY + 26, '#F4B41A', 'center');

  ctx.font = '7px "Press Start 2P", monospace';
  drawTextShadow(
    ctx,
    'TAP TO DEFEND THE CROPS',
    LOGICAL_WIDTH / 2,
    bannerY + 47,
    pulse ? '#86EFAC' : '#EFE9DE',
    'center',
  );
}
