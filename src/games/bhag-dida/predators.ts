import { drawDida } from '../../shared/dida/sprite';
import {
  drawGridSprite,
  getGridSpriteAspect,
  runnerAssets,
} from '../../shared/runnerAssets';
import { drawContactShadow, drawRunnerCharacter } from '../../shared/runnerScenery';
import type { RunnerCharacter } from '../../shared/types';
import { DIDA_HEIGHT, DIDA_PIXEL_SIZE, DIDA_WIDTH } from './constants';
import type { PredatorType } from './types';

export interface PredatorMeta {
  kind: PredatorType;
  name: string;
  badgeText: string;
  speedPressure: number;
  stumblePenalty: number;
  accentColor: string;
}

export const PREDATOR_META: Record<PredatorType, PredatorMeta> = {
  bagh: {
    kind: 'bagh',
    name: 'BAGH',
    badgeText: 'MAULED BY BAGH',
    speedPressure: 4.4,
    stumblePenalty: 28,
    accentColor: '#E88D2A',
  },
  reekh: {
    kind: 'reekh',
    name: 'REEKH',
    badgeText: 'CAUGHT BY REEKH',
    speedPressure: 3.6,
    stumblePenalty: 34,
    accentColor: '#8B9BB4',
  },
  masad: {
    kind: 'masad',
    name: 'MASAD',
    badgeText: 'CLAIMED BY MASAD',
    speedPressure: 4.8,
    stumblePenalty: 26,
    accentColor: '#A8DADC',
  },
};

export const PREDATOR_SEQUENCE: PredatorType[] = ['bagh', 'reekh', 'masad'];

export function drawPredatorChase(
  ctx: CanvasRenderingContext2D,
  kind: PredatorType,
  x: number,
  groundY: number,
  timeMs: number,
  chaseGap = 96,
): void {
  const px = Math.round(x);
  const stride = Math.floor(timeMs / 95) % 2;
  const predImg = runnerAssets.spritesPredators;

  if (runnerAssets.predatorsLoaded && predImg) {
    if (kind === 'bagh') {
      const col = Math.floor(timeMs / 135) % 2;
      const drawH = 30;
      const drawW = Math.round(drawH * getGridSpriteAspect(predImg, 3, 3, 0, col));
      drawContactShadow(ctx, px - 10 + drawW / 2, groundY + 1, drawW * 0.42, 3, 0.35);
      drawGridSprite(ctx, predImg, 3, 3, 0, col, px - 10, groundY - drawH + 1, drawW, drawH);
      return;
    }
    if (kind === 'reekh') {
      const col = Math.floor(timeMs / 150) % 2;
      const drawH = 36;
      const drawW = Math.round(drawH * getGridSpriteAspect(predImg, 3, 3, 1, col));
      drawContactShadow(ctx, px - 10 + drawW / 2, groundY + 1, drawW * 0.42, 3, 0.35);
      drawGridSprite(ctx, predImg, 3, 3, 1, col, px - 10, groundY - drawH + 1, drawW, drawH);
      return;
    }
    const hoverBob = Math.round(Math.sin(timeMs * 0.007) * 3.5);
    const col = chaseGap < 48 || Math.floor(timeMs / 240) % 2 === 1 ? 1 : 0;
    const drawH = 42;
    const drawW = Math.round(drawH * getGridSpriteAspect(predImg, 3, 3, 2, col));
    const proximityBoost = chaseGap < 44 ? 0.08 : 0;
    drawContactShadow(ctx, px - 6 + drawW / 2, groundY + 1, drawW * 0.32, 3, 0.26);
    ctx.save();
    ctx.globalAlpha = 0.84 + Math.sin(timeMs * 0.01) * 0.06 + proximityBoost;
    drawGridSprite(
      ctx,
      predImg,
      3,
      3,
      2,
      col,
      px - 6,
      groundY - drawH + hoverBob,
      drawW,
      drawH,
    );
    ctx.restore();
    return;
  }

  switch (kind) {
    case 'bagh':
      drawBagh(ctx, px, groundY - 24 + (stride ? -1 : 0), stride, false);
      break;
    case 'reekh':
      drawReekh(ctx, px, groundY - 30 + (stride ? -1 : 0), stride, false);
      break;
    case 'masad': {
      const hoverBob = Math.round(Math.sin(timeMs * 0.007) * 3.5);
      const proximityBoost = chaseGap < 44 ? 0.06 : 0;
      const alpha = 0.78 + Math.sin(timeMs * 0.01) * 0.06 + proximityBoost;
      drawMasad(ctx, px, groundY - 38 + hoverBob, timeMs, alpha);
      break;
    }
  }
}

export function drawTakedownSequence(
  ctx: CanvasRenderingContext2D,
  kind: PredatorType,
  progress: number, // 0..1 over 1.2s
  didaX: number,
  didaY: number,
  groundY: number,
  timeMs: number,
  character: RunnerCharacter = 'dida',
): void {
  const flash = Math.floor(timeMs / 70) % 2 === 0;

  const drawFallenRunner = (yPos: number, flashWhite: boolean) => {
    const drew = drawRunnerCharacter(ctx, {
      character,
      x: didaX,
      y: yPos,
      boxWidth: DIDA_WIDTH,
      boxHeight: DIDA_HEIGHT,
      groundY,
      state: 'hurt',
      timeMs,
      flashWhite,
    });
    if (!drew) {
      drawDida(ctx, {
        x: didaX,
        y: yPos,
        pixelSize: DIDA_PIXEL_SIZE,
        state: 'hurt',
        timeMs,
        flashWhite,
      });
    }
  };

  if (kind === 'bagh') {
    // Bagh pounces forward onto Dida and slashes
    const pounceT = Math.min(1, progress / 0.35);
    const arcY = Math.sin(pounceT * Math.PI) * 24;
    const baghX = didaX - 38 + pounceT * 32;
    const baghY = groundY - 24 - arcY;

    drawFallenRunner(
      Math.min(groundY - 36, didaY + (progress > 0.35 ? 6 : 0)),
      progress > 0.3 && progress < 0.7 && flash,
    );

    const predImg = runnerAssets.spritesPredators;
    if (runnerAssets.predatorsLoaded && predImg) {
      const col = progress > 0.25 ? 2 : 1;
      const drawH = col === 2 ? 34 : 30;
      const drawW = Math.round(drawH * getGridSpriteAspect(predImg, 3, 3, 0, col));
      drawGridSprite(ctx, predImg, 3, 3, 0, col, Math.round(baghX) - 10, Math.round(groundY - drawH - arcY + 1), drawW, drawH);
    } else {
      drawBagh(ctx, Math.round(baghX), Math.round(baghY), Math.floor(timeMs / 90) % 2, progress > 0.35);
    }

    // Crisp diagonal slash swipe trails
    if (progress > 0.32 && progress < 0.85) {
      drawSlashMark(ctx, didaX + 6, groundY - 34, 24, progress);
    }
    return;
  }

  if (kind === 'reekh') {
    // Reekh charges in, rears up tall (0.2..0.55), then slams down (0.55..1.0)
    const approachT = Math.min(1, progress / 0.25);
    const bearX = didaX - 44 + approachT * 28;
    const rearing = progress >= 0.2 && progress < 0.58;
    const slamOffset = progress >= 0.58 && progress < 0.75 ? 4 : 0;

    drawFallenRunner(
      Math.min(groundY - 34, didaY + slamOffset),
      progress > 0.55 && progress < 0.85 && flash,
    );

    const predImg = runnerAssets.spritesPredators;
    if (runnerAssets.predatorsLoaded && predImg) {
      const col = rearing ? 2 : 1;
      const drawH = rearing ? 46 : 36;
      const drawW = Math.round(drawH * getGridSpriteAspect(predImg, 3, 3, 1, col));
      drawGridSprite(ctx, predImg, 3, 3, 1, col, Math.round(bearX) - 8, groundY - drawH + 1, drawW, drawH);
    } else {
      drawReekh(
        ctx,
        Math.round(bearX),
        groundY - (rearing ? 42 : 30),
        Math.floor(timeMs / 100) % 2,
        rearing,
      );
    }

    if (progress >= 0.56 && progress < 0.92) {
      drawSlashMark(ctx, didaX + 4, groundY - 30, 26, progress);
    }
    return;
  }

  // Masad (Pahadi mountain spirit): rushes through & wraps around Dida as Dida fades into mist
  const glideT = Math.min(1, progress / 0.38);
  const spiritX = didaX - 42 + glideT * 42;
  const hoverBob = Math.round(Math.sin(timeMs * 0.012) * 3);
  const didaFade = progress > 0.25 ? Math.max(0.14, 1 - (progress - 0.25) * 1.15) : 1;
  const collapseOffset = progress > 0.25 ? Math.min(8, (progress - 0.25) * 14) : 0;

  ctx.save();
  ctx.globalAlpha = didaFade;
  drawFallenRunner(
    Math.min(groundY - 32, didaY + collapseOffset),
    progress > 0.28 && progress < 0.65 && flash,
  );
  ctx.restore();

  // Swirling pale-mist & crimson spirit shroud around Dida
  if (progress > 0.22) {
    const orbit = timeMs * 0.012;
    for (let i = 0; i < 6; i++) {
      const ang = orbit + (i * Math.PI) / 3;
      const mx = Math.round(didaX + 14 + Math.cos(ang) * (16 - progress * 5));
      const my = Math.round(didaY + 18 + Math.sin(ang) * 12);
      ctx.fillStyle = i % 2 === 0 ? '#A8DADC' : '#9E2A2B';
      ctx.fillRect(mx, my, 3, 3);
    }
  }

  const predImg = runnerAssets.spritesPredators;
  if (runnerAssets.predatorsLoaded && predImg) {
    const col = progress >= 0.45 ? 2 : 1;
    const drawH = 44;
    const drawW = Math.round(drawH * getGridSpriteAspect(predImg, 3, 3, 2, col));
    ctx.save();
    ctx.globalAlpha = 0.88;
    drawGridSprite(
      ctx,
      predImg,
      3,
      3,
      2,
      col,
      Math.round(spiritX) - 6,
      groundY - drawH + hoverBob,
      drawW,
      drawH,
    );
    ctx.restore();
    return;
  }

  drawMasad(
    ctx,
    Math.round(spiritX),
    groundY - 40 + hoverBob,
    timeMs,
    0.86,
  );
}

function drawSlashMark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  progress: number,
): void {
  const step = Math.floor(progress * 12) % 2;
  ctx.fillStyle = step === 0 ? '#FFF6E5' : '#E0243C';
  for (let i = 0; i < size; i += 3) {
    ctx.fillRect(Math.round(x + i), Math.round(y + i * 0.7), 4, 2);
    ctx.fillRect(Math.round(x + i + 4), Math.round(y + i * 0.7 - 4), 3, 2);
  }
}

function drawBagh(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  stride: number,
  lunging: boolean,
): void {
  // Whip tail
  ctx.fillStyle = '#160F1D';
  ctx.fillRect(x - 6, y + 6 + stride * 2, 8, 3);
  ctx.fillStyle = '#E88D2A';
  ctx.fillRect(x - 5, y + 7 + stride * 2, 6, 2);

  // Sleek body
  ctx.fillStyle = '#160F1D';
  ctx.fillRect(x + 1, y + 4, 28, 13);
  ctx.fillStyle = '#E88D2A';
  ctx.fillRect(x + 3, y + 5, 24, 10);
  // Cream belly
  ctx.fillStyle = '#F5EAD4';
  ctx.fillRect(x + 6, y + 12, 16, 3);

  // Dark stripes / rosettes
  ctx.fillStyle = '#160F1D';
  ctx.fillRect(x + 7, y + 6, 3, 5);
  ctx.fillRect(x + 13, y + 5, 3, 6);
  ctx.fillRect(x + 19, y + 6, 3, 5);

  // Head & open jaws
  const headX = x + 24;
  const headY = y + (lunging ? 1 : 2);
  ctx.fillStyle = '#160F1D';
  ctx.fillRect(headX, headY, 12, 11);
  ctx.fillStyle = '#E88D2A';
  ctx.fillRect(headX + 1, headY + 1, 10, 8);
  // Ear & glowing eye
  ctx.fillStyle = '#160F1D';
  ctx.fillRect(headX + 2, headY - 2, 3, 3);
  ctx.fillStyle = '#F4B41A';
  ctx.fillRect(headX + 6, headY + 3, 2, 2);
  // Fangs
  ctx.fillStyle = '#FFF6E5';
  ctx.fillRect(headX + 8, headY + 7, 3, 2);

  // Bounding paws
  ctx.fillStyle = '#160F1D';
  ctx.fillRect(x + 4 + stride * 3, y + 17, 5, 6);
  ctx.fillRect(x + 22 - stride * 3, y + 17, 6, 6);
}

function drawReekh(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  stride: number,
  rearing: boolean,
): void {
  if (rearing) {
    // Tall rearing Himalayan black bear
    ctx.fillStyle = '#160F1D';
    ctx.fillRect(x + 4, y + 2, 24, 34);
    ctx.fillStyle = '#26212B';
    ctx.fillRect(x + 6, y + 4, 20, 30);
    // White chest V crescent
    ctx.fillStyle = '#EFE9DE';
    ctx.fillRect(x + 13, y + 14, 8, 3);
    ctx.fillRect(x + 15, y + 17, 4, 3);
    // Raised claws
    ctx.fillStyle = '#EFE9DE';
    ctx.fillRect(x + 25, y + 10, 5, 3);
    ctx.fillRect(x + 25, y + 18, 5, 3);
    // Snout & eye
    ctx.fillStyle = '#4A3B32';
    ctx.fillRect(x + 20, y + 6, 7, 5);
    ctx.fillStyle = '#E0243C';
    ctx.fillRect(x + 17, y + 5, 2, 2);
    return;
  }

  // Heavy lumbering bear
  ctx.fillStyle = '#160F1D';
  ctx.fillRect(x, y + 4, 32, 18);
  ctx.fillStyle = '#26212B';
  ctx.fillRect(x + 2, y + 6, 28, 14);
  ctx.fillStyle = '#3E3744';
  ctx.fillRect(x + 4, y + 6, 18, 4);

  // Head & pale snout
  ctx.fillStyle = '#160F1D';
  ctx.fillRect(x + 26, y + 6, 11, 12);
  ctx.fillStyle = '#26212B';
  ctx.fillRect(x + 27, y + 7, 9, 9);
  ctx.fillStyle = '#7A685B';
  ctx.fillRect(x + 32, y + 11, 5, 4);
  // White chest chevron
  ctx.fillStyle = '#EFE9DE';
  ctx.fillRect(x + 24, y + 16, 4, 3);
  // Angry eye
  ctx.fillStyle = '#F4B41A';
  ctx.fillRect(x + 30, y + 9, 2, 2);

  // Heavy paws
  ctx.fillStyle = '#160F1D';
  ctx.fillRect(x + 3 + stride * 2, y + 22, 7, 7);
  ctx.fillRect(x + 20 - stride * 2, y + 22, 7, 7);
}

function drawMasad(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  timeMs: number,
  alpha = 0.82,
): void {
  const wisp = Math.floor(timeMs / 120) % 2;

  ctx.save();
  ctx.globalAlpha = Math.max(0.55, Math.min(0.95, alpha));

  // Faint ghostly cyan aura
  ctx.fillStyle = 'rgba(168, 218, 220, 0.22)';
  ctx.fillRect(x + 2, y - 2, 26, 32);

  // Drifting ectoplasm / mist pixels trailing behind
  ctx.fillStyle = '#A8DADC';
  ctx.fillRect(x - 5 - wisp * 2, y + 8, 4, 2);
  ctx.fillRect(x - 10 + wisp, y + 16, 5, 2);
  ctx.fillRect(x - 7 - wisp, y + 23, 4, 2);

  // Tattered Pahadi spirit hood & pale misty white/cyan shroud
  ctx.fillStyle = '#6A9FB5';
  ctx.fillRect(x + 7, y, 14, 3);
  ctx.fillRect(x + 4, y + 3, 20, 9);
  ctx.fillRect(x + 2, y + 12, 24, 12);

  // Pale misty shroud highlights
  ctx.fillStyle = '#E6F4F8';
  ctx.fillRect(x + 8, y + 1, 12, 3);
  ctx.fillRect(x + 6, y + 4, 16, 8);
  ctx.fillRect(x + 4, y + 12, 20, 10);

  // Inner cyan robe folds
  ctx.fillStyle = '#A8DADC';
  ctx.fillRect(x + 6, y + 14, 5, 8);
  ctx.fillRect(x + 15, y + 13, 6, 9);

  // Shadowed hollow face opening
  ctx.fillStyle = '#162333';
  ctx.fillRect(x + 12, y + 4, 11, 7);

  // Hollow glowing red / amber eyes
  ctx.fillStyle = '#9E2A2B';
  ctx.fillRect(x + 14, y + 6, 3, 3);
  ctx.fillRect(x + 19, y + 6, 3, 3);
  ctx.fillStyle = '#FFD166';
  ctx.fillRect(x + 15, y + 7, 2, 2);
  ctx.fillRect(x + 20, y + 7, 2, 2);

  // Wispy smoke tendrils fading at the bottom (no legs)
  ctx.fillStyle = '#A8DADC';
  ctx.fillRect(x + 3, y + 24 + wisp, 5, 4);
  ctx.fillRect(x + 11, y + 24 + (1 - wisp), 6, 5);
  ctx.fillRect(x + 20, y + 24 + wisp, 5, 4);
  ctx.fillStyle = '#6A9FB5';
  ctx.fillRect(x + 5, y + 28 + wisp, 3, 3);
  ctx.fillRect(x + 13, y + 29 + (1 - wisp), 3, 3);

  ctx.restore();
}
