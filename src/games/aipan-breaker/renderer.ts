import { type DidaAnimState, drawDida } from '../../shared/dida/sprite';
import { DIDA_THEME } from '../../shared/dida/theme';
import {
  LOGICAL_WIDTH,
  TOP_WALL_Y,
  WALL_MARGIN,
  WIDE_DURATION_SEC,
  FIREBALL_DURATION_SEC,
} from './constants';
import type {
  BallEntity,
  BreakerParticle,
  BrickEntity,
  FloatingText,
  PaddleState,
  PowerUpEntity,
  ShockwaveRing,
} from './types';

export interface BreakerRenderState {
  timeMs: number;
  logicalHeight: number;
  wave: number;
  patternName: string;
  lives: number;
  paddle: PaddleState;
  balls: BallEntity[];
  bricks: BrickEntity[];
  powerUps: PowerUpEntity[];
  shockwaves: ShockwaveRing[];
  particles: BreakerParticle[];
  floatingTexts: FloatingText[];
  wideTimer: number;
  fireballTimer: number;
  didaState: DidaAnimState;
  didaFlash: boolean;
  shakeX: number;
  shakeY: number;
  isIdlePrompt: boolean;
  hasDockedBall: boolean;
}

export function renderAipanBreaker(
  ctx: CanvasRenderingContext2D,
  state: BreakerRenderState,
): void {
  const { logicalHeight } = state;

  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, LOGICAL_WIDTH, logicalHeight);
  ctx.save();
  ctx.translate(Math.round(state.shakeX), Math.round(state.shakeY));

  // 1. Deep Terracotta (Gerua) Backdrop & Aipan Border Frame
  ctx.fillStyle = '#291014';
  ctx.fillRect(0, 0, LOGICAL_WIDTH, logicalHeight);

  // Inner sacred court
  ctx.fillStyle = '#1E0B0F';
  ctx.fillRect(
    WALL_MARGIN,
    TOP_WALL_Y,
    LOGICAL_WIDTH - WALL_MARGIN * 2,
    logicalHeight - TOP_WALL_Y,
  );

  // Faint center Aipan Chowki lotus watermark
  drawCourtWatermark(ctx, logicalHeight);

  // Crisp white rice-paste (Biswar) Aipan frame & side border dots
  drawAipanFrame(ctx, logicalHeight);

  // 2. Shockwaves (from Brass Ghanti blocks)
  for (const sw of state.shockwaves) {
    const alpha = Math.max(0, sw.life / sw.maxLife);
    ctx.strokeStyle = `rgba(244, 180, 26, ${(alpha * 0.75).toFixed(2)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(Math.round(sw.x), Math.round(sw.y), Math.round(sw.radius), 0, Math.PI * 2);
    ctx.stroke();
  }

  // 3. Bricks
  for (const brick of state.bricks) {
    drawBrick(ctx, brick);
  }

  // 4. Falling Power-Ups
  for (const pu of state.powerUps) {
    drawPowerUp(ctx, pu, state.timeMs);
  }

  // 5. Carved Walnut Paddle
  drawWalnutPaddle(ctx, state.paddle, state.wideTimer > 0);

  // 6. Small Animated Dida Perched at Bottom-Left Beside the Court
  drawDida(ctx, {
    x: 14,
    y: logicalHeight - 21,
    pixelSize: 1,
    state: state.didaState,
    timeMs: state.timeMs,
    flashWhite: state.didaFlash,
  });

  // 7. Balls (Brass Orb or Buransh Fireball)
  const fireballActive = state.fireballTimer > 0;
  for (const ball of state.balls) {
    drawBall(ctx, ball, fireballActive, state.timeMs);
  }

  // 8. Particles & Floating Score Popups
  for (const p of state.particles) {
    ctx.fillStyle = p.color;
    ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
  }

  for (const ft of state.floatingTexts) {
    ctx.font = 'bold 8px "Press Start 2P", monospace';
    ctx.fillStyle = '#160F1D';
    ctx.fillText(ft.text, Math.round(ft.x) + 1, Math.round(ft.y) + 1);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
  }

  // 9. Top HUD Strip (above TOP_WALL_Y, drawn last)
  drawTopHud(ctx, state);

  // 10. Docked Ball Launch Hint or Idle Banner
  if (state.isIdlePrompt) {
    const pulse = Math.floor(state.timeMs / 420) % 2 === 0;
    const bannerY = Math.round(logicalHeight * 0.56);
    ctx.fillStyle = 'rgba(22, 21, 19, 0.88)';
    ctx.fillRect(52, bannerY, LOGICAL_WIDTH - 104, 52);
    ctx.strokeStyle = '#EFE9DE';
    ctx.lineWidth = 2;
    ctx.strokeRect(53, bannerY + 1, LOGICAL_WIDTH - 106, 50);

    ctx.textAlign = 'center';
    ctx.font = 'bold 10px "Press Start 2P", monospace';
    ctx.fillStyle = '#EFE9DE';
    ctx.fillText('AIPAN BREAKER', LOGICAL_WIDTH / 2, bannerY + 20);

    ctx.font = '8px "Press Start 2P", monospace';
    ctx.fillStyle = pulse ? '#F4B41A' : '#EFE9DE';
    ctx.fillText('TAP OR SPACE TO LAUNCH', LOGICAL_WIDTH / 2, bannerY + 39);
    ctx.textAlign = 'left';
  } else if (state.hasDockedBall) {
    const pulse = Math.floor(state.timeMs / 420) % 2 === 0;
    ctx.textAlign = 'center';
    ctx.font = '7px "Press Start 2P", monospace';
    ctx.fillStyle = pulse ? '#F4B41A' : '#ABA396';
    ctx.fillText('TAP OR SPACE TO LAUNCH', LOGICAL_WIDTH / 2, state.paddle.y - 16);
    ctx.textAlign = 'left';
  }

  ctx.restore();
}

function drawCourtWatermark(
  ctx: CanvasRenderingContext2D,
  logicalHeight: number,
): void {
  const cx = LOGICAL_WIDTH / 2;
  const cy = Math.round((TOP_WALL_Y + logicalHeight) * 0.56);
  ctx.strokeStyle = 'rgba(239, 233, 222, 0.05)';
  ctx.lineWidth = 2;

  ctx.beginPath();
  ctx.moveTo(cx, cy - 36);
  ctx.lineTo(cx + 36, cy);
  ctx.lineTo(cx, cy + 36);
  ctx.lineTo(cx - 36, cy);
  ctx.closePath();
  ctx.stroke();

  ctx.strokeRect(cx - 18, cy - 18, 36, 36);
}

function drawAipanFrame(
  ctx: CanvasRenderingContext2D,
  logicalHeight: number,
): void {
  // Rice-paste white court rules
  ctx.fillStyle = '#EFE9DE';
  ctx.fillRect(WALL_MARGIN - 2, TOP_WALL_Y - 2, LOGICAL_WIDTH - (WALL_MARGIN - 2) * 2, 2);
  ctx.fillRect(WALL_MARGIN - 2, TOP_WALL_Y, 2, logicalHeight - TOP_WALL_Y);
  ctx.fillRect(LOGICAL_WIDTH - WALL_MARGIN, TOP_WALL_Y, 2, logicalHeight - TOP_WALL_Y);

  // Rhythmic Biswar rice-paste dots along side borders
  ctx.fillStyle = 'rgba(239, 233, 222, 0.65)';
  for (let y = TOP_WALL_Y + 8; y < logicalHeight - 8; y += 16) {
    ctx.fillRect(4, y, 2, 2);
    ctx.fillRect(LOGICAL_WIDTH - 6, y, 2, 2);
  }
}

function drawBrick(ctx: CanvasRenderingContext2D, brick: BrickEntity): void {
  const x = Math.round(brick.x);
  const y = Math.round(brick.y);
  const w = brick.width;
  const h = brick.height;

  if (brick.hitFlashTimer > 0) {
    ctx.fillStyle = '#FFF6E5';
    ctx.fillRect(x, y, w, h);
    return;
  }

  switch (brick.kind) {
    case 'gerua': {
      ctx.fillStyle = '#160F1D';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#A62C2B';
      ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
      ctx.fillStyle = '#C94240';
      ctx.fillRect(x + 1, y + 1, w - 2, 2);
      // Biswar rice-paste center diamond & corner dots
      ctx.fillStyle = '#EFE9DE';
      ctx.fillRect(x + Math.floor(w / 2) - 2, y + 5, 4, 2);
      ctx.fillRect(x + Math.floor(w / 2) - 1, y + 4, 2, 4);
      ctx.fillRect(x + 3, y + 5, 1, 2);
      ctx.fillRect(x + w - 4, y + 5, 1, 2);
      break;
    }

    case 'biswar': {
      ctx.fillStyle = '#160F1D';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = brick.hp === 1 ? '#CFC7B8' : '#EFE9DE';
      ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
      ctx.fillStyle = '#FFFDF9';
      ctx.fillRect(x + 1, y + 1, w - 2, 2);
      // Inner terracotta Aipan star
      ctx.fillStyle = '#9E2A2B';
      ctx.fillRect(x + Math.floor(w / 2) - 3, y + 5, 6, 2);
      ctx.fillRect(x + Math.floor(w / 2) - 1, y + 3, 2, 6);

      if (brick.hp === 1) {
        // Visible crack pattern on damaged Biswar tile
        ctx.fillStyle = '#160F1D';
        ctx.fillRect(x + 6, y + 2, 2, 3);
        ctx.fillRect(x + 8, y + 5, 2, 3);
        ctx.fillRect(x + 20, y + 6, 2, 4);
      }
      break;
    }

    case 'ghanti': {
      ctx.fillStyle = '#160F1D';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#D88C28';
      ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
      ctx.fillStyle = '#F4B41A';
      ctx.fillRect(x + 1, y + 1, w - 2, 3);
      // Small brass temple bell silhouette
      ctx.fillStyle = '#FFF6E5';
      const cx = x + Math.floor(w / 2);
      ctx.fillRect(cx - 2, y + 3, 4, 4);
      ctx.fillRect(cx - 3, y + 7, 6, 2);
      ctx.fillStyle = '#160F1D';
      ctx.fillRect(cx - 1, y + 9, 2, 1);
      break;
    }

    case 'pathal': {
      ctx.fillStyle = '#160F1D';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#4B5568';
      ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
      ctx.fillStyle = '#6B768A';
      ctx.fillRect(x + 1, y + 1, w - 2, 2);
      // Corner rivets
      ctx.fillStyle = '#9CA3AF';
      ctx.fillRect(x + 3, y + 3, 2, 2);
      ctx.fillRect(x + w - 5, y + 3, 2, 2);
      ctx.fillRect(x + 3, y + h - 5, 2, 2);
      ctx.fillRect(x + w - 5, y + h - 5, 2, 2);
      break;
    }
  }
}

function drawWalnutPaddle(
  ctx: CanvasRenderingContext2D,
  paddle: PaddleState,
  isWide: boolean,
): void {
  const x = Math.round(paddle.x);
  const y = Math.round(paddle.y);
  const w = Math.round(paddle.width);
  const h = paddle.height;

  // Outline
  ctx.fillStyle = '#160F1D';
  ctx.fillRect(x, y, w, h);

  // Carved walnut wood body
  ctx.fillStyle = '#6E4022';
  ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
  ctx.fillStyle = '#9C6239';
  ctx.fillRect(x + 2, y + 1, w - 4, 3);

  // End caps (golden when Wide Walnut active, cream Aipan otherwise)
  ctx.fillStyle = isWide ? '#F4B41A' : '#EFE9DE';
  ctx.fillRect(x + 2, y + 2, 5, h - 4);
  ctx.fillRect(x + w - 7, y + 2, 5, h - 4);

  // Center aiming notch
  ctx.fillStyle = '#F4B41A';
  ctx.fillRect(x + Math.floor(w / 2) - 2, y + 2, 4, 2);
}

function drawBall(
  ctx: CanvasRenderingContext2D,
  ball: BallEntity,
  fireball: boolean,
  timeMs: number,
): void {
  const cx = Math.round(ball.x);
  const cy = Math.round(ball.y);

  if (fireball) {
    const flicker = Math.floor(timeMs / 80) % 2;
    ctx.fillStyle = 'rgba(224, 36, 60, 0.45)';
    ctx.fillRect(cx - 5 - flicker, cy - 5 - flicker, 10 + flicker * 2, 10 + flicker * 2);
    ctx.fillStyle = '#160F1D';
    ctx.fillRect(cx - 4, cy - 4, 8, 8);
    ctx.fillStyle = '#E0243C';
    ctx.fillRect(cx - 3, cy - 3, 6, 6);
    ctx.fillStyle = '#F4B41A';
    ctx.fillRect(cx - 2, cy - 2, 4, 4);
    ctx.fillStyle = '#FFF6E5';
    ctx.fillRect(cx - 1, cy - 1, 2, 2);
    return;
  }

  // Glowing brass/white ball
  ctx.fillStyle = 'rgba(244, 180, 26, 0.3)';
  ctx.fillRect(cx - 5, cy - 5, 10, 10);
  ctx.fillStyle = '#160F1D';
  ctx.fillRect(cx - 3, cy - 4, 6, 8);
  ctx.fillRect(cx - 4, cy - 3, 8, 6);
  ctx.fillStyle = '#F4B41A';
  ctx.fillRect(cx - 3, cy - 3, 6, 6);
  ctx.fillStyle = '#FFF6E5';
  ctx.fillRect(cx - 2, cy - 2, 3, 3);
}

function drawPowerUp(
  ctx: CanvasRenderingContext2D,
  pu: PowerUpEntity,
  timeMs: number,
): void {
  const x = Math.round(pu.x);
  const y = Math.round(pu.y);
  const s = pu.size;
  const shimmer = Math.floor((timeMs + pu.bobPhase * 100) / 180) % 2;

  if (pu.kind === 'kafal' || pu.kind === 'kafal-burst') {
    if (pu.kind === 'kafal-burst') {
      ctx.fillStyle = 'rgba(244, 180, 26, 0.32)';
      ctx.fillRect(x - 2, y - 2, s + 4, s + 4);
    }
    ctx.fillStyle = '#72B043';
    ctx.fillRect(x + 5, y, 4, 2);
    ctx.fillStyle = '#160F1D';
    ctx.fillRect(x + 2, y + 2, s - 4, s - 2);
    ctx.fillRect(x + 1, y + 3, s - 2, s - 4);
    ctx.fillStyle = pu.kind === 'kafal-burst' && shimmer ? '#F4B41A' : DIDA_THEME.kafalRed;
    ctx.fillRect(x + 3, y + 3, s - 6, s - 4);
    ctx.fillStyle = DIDA_THEME.kafalHighlight;
    ctx.fillRect(x + 4, y + 4, 2, 2);
    return;
  }

  // Token capsule
  ctx.fillStyle = '#160F1D';
  ctx.fillRect(x, y, s, s);

  if (pu.kind === 'multiball') {
    ctx.fillStyle = '#F4B41A';
    ctx.fillRect(x + 1, y + 1, s - 2, s - 2);
    // 3 mini balls
    ctx.fillStyle = '#160F1D';
    ctx.fillRect(x + 6, y + 3, 2, 2);
    ctx.fillRect(x + 3, y + 8, 2, 2);
    ctx.fillRect(x + 9, y + 8, 2, 2);
  } else if (pu.kind === 'wide') {
    ctx.fillStyle = '#8A5626';
    ctx.fillRect(x + 1, y + 1, s - 2, s - 2);
    ctx.fillStyle = '#EFE9DE';
    ctx.fillRect(x + 2, y + 6, s - 4, 2);
    ctx.fillRect(x + 3, y + 4, 2, 6);
    ctx.fillRect(x + s - 5, y + 4, 2, 6);
  } else {
    // Buransh fireball
    ctx.fillStyle = '#E0243C';
    ctx.fillRect(x + 1, y + 1, s - 2, s - 2);
    ctx.fillStyle = '#F4B41A';
    ctx.fillRect(x + 4, y + 3, 6, 8);
    ctx.fillStyle = '#FFF6E5';
    ctx.fillRect(x + 6, y + 5, 2, 4);
  }
}

function drawTopHud(
  ctx: CanvasRenderingContext2D,
  state: BreakerRenderState,
): void {
  // Lives pips (left)
  for (let i = 0; i < 3; i++) {
    const px = WALL_MARGIN + i * 11;
    const active = i < state.lives;
    ctx.fillStyle = active ? '#E0243C' : '#4A262B';
    ctx.fillRect(px, 8, 7, 7);
    if (active) {
      ctx.fillStyle = '#FF758F';
      ctx.fillRect(px + 1, yLifeHighlight(), 2, 2);
    }
  }

  // Wave & Pattern label
  ctx.font = 'bold 7px "Press Start 2P", monospace';
  ctx.fillStyle = '#EFE9DE';
  ctx.fillText(`W${state.wave} ${state.patternName}`, WALL_MARGIN + 38, 15);

  // Active Power-Up Timers (right)
  let rightCursor = LOGICAL_WIDTH - WALL_MARGIN;
  if (state.fireballTimer > 0) {
    const ratio = state.fireballTimer / FIREBALL_DURATION_SEC;
    const pillW = 48;
    rightCursor -= pillW;
    ctx.fillStyle = '#4A1820';
    ctx.fillRect(rightCursor, 7, pillW, 11);
    ctx.fillStyle = '#E0243C';
    ctx.fillRect(rightCursor + 1, 8, Math.max(2, Math.round((pillW - 2) * ratio)), 9);
    ctx.font = 'bold 6px "Press Start 2P", monospace';
    ctx.fillStyle = '#FFF6E5';
    ctx.fillText('FIRE', rightCursor + 10, 15);
    rightCursor -= 4;
  }

  if (state.wideTimer > 0) {
    const ratio = state.wideTimer / WIDE_DURATION_SEC;
    const pillW = 48;
    rightCursor -= pillW;
    ctx.fillStyle = '#3B2514';
    ctx.fillRect(rightCursor, 7, pillW, 11);
    ctx.fillStyle = '#F4B41A';
    ctx.fillRect(rightCursor + 1, 8, Math.max(2, Math.round((pillW - 2) * ratio)), 9);
    ctx.font = 'bold 6px "Press Start 2P", monospace';
    ctx.fillStyle = '#160F1D';
    ctx.fillText('WIDE', rightCursor + 10, 15);
  }
}

function yLifeHighlight(): number {
  return 9;
}
