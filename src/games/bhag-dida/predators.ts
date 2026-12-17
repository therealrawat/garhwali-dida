import { drawDida } from '../../shared/dida/sprite';
import { DIDA_PIXEL_SIZE } from './constants';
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
    badgeText: 'GORED BY MASAD',
    speedPressure: 4.8,
    stumblePenalty: 26,
    accentColor: '#B86B43',
  },
};

export const PREDATOR_SEQUENCE: PredatorType[] = ['bagh', 'reekh', 'masad'];

export function drawPredatorChase(
  ctx: CanvasRenderingContext2D,
  kind: PredatorType,
  x: number,
  groundY: number,
  timeMs: number,
): void {
  const px = Math.round(x);
  const stride = Math.floor(timeMs / 95) % 2;

  switch (kind) {
    case 'bagh':
      drawBagh(ctx, px, groundY - 24 + (stride ? -1 : 0), stride, false);
      break;
    case 'reekh':
      drawReekh(ctx, px, groundY - 30 + (stride ? -1 : 0), stride, false);
      break;
    case 'masad':
      drawMasad(ctx, px, groundY - 22 + (stride ? -1 : 0), stride);
      break;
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
): void {
  const flash = Math.floor(timeMs / 70) % 2 === 0;

  if (kind === 'bagh') {
    // Bagh pounces forward onto Dida and slashes
    const pounceT = Math.min(1, progress / 0.35);
    const arcY = Math.sin(pounceT * Math.PI) * 24;
    const baghX = didaX - 38 + pounceT * 32;
    const baghY = groundY - 24 - arcY;

    drawDida(ctx, {
      x: didaX,
      y: Math.min(groundY - 36, didaY + (progress > 0.35 ? 6 : 0)),
      pixelSize: DIDA_PIXEL_SIZE,
      state: 'hurt',
      timeMs,
      flashWhite: progress > 0.3 && progress < 0.7 && flash,
    });

    drawBagh(ctx, Math.round(baghX), Math.round(baghY), Math.floor(timeMs / 90) % 2, progress > 0.35);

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

    drawDida(ctx, {
      x: didaX,
      y: Math.min(groundY - 34, didaY + slamOffset),
      pixelSize: DIDA_PIXEL_SIZE,
      state: 'hurt',
      timeMs,
      flashWhite: progress > 0.55 && progress < 0.85 && flash,
    });

    drawReekh(
      ctx,
      Math.round(bearX),
      groundY - (rearing ? 42 : 30),
      Math.floor(timeMs / 100) % 2,
      rearing,
    );

    if (progress >= 0.56 && progress < 0.92) {
      drawSlashMark(ctx, didaX + 4, groundY - 30, 26, progress);
    }
    return;
  }

  // Masad: rams head-first, tosses Dida into the air with tusk slashes
  const ramT = Math.min(1, progress / 0.3);
  const boarX = didaX - 38 + ramT * 30;
  const tossT = progress > 0.28 ? Math.min(1, (progress - 0.28) / 0.68) : 0;
  const tossArc = tossT > 0 ? Math.sin(tossT * Math.PI) * 38 : 0;

  drawDida(ctx, {
    x: didaX + tossT * 10,
    y: didaY - tossArc,
    pixelSize: DIDA_PIXEL_SIZE,
    state: 'hurt',
    timeMs,
    flashWhite: progress > 0.28 && progress < 0.65 && flash,
  });

  drawMasad(ctx, Math.round(boarX), groundY - 22, Math.floor(timeMs / 80) % 2);

  if (progress > 0.25 && progress < 0.72) {
    drawSlashMark(ctx, didaX + 8, groundY - 28, 20, progress);
  }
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
  stride: number,
): void {
  // Bristled mountain wild boar
  ctx.fillStyle = '#160F1D';
  ctx.fillRect(x + 2, y + 4, 26, 13);
  // Dark dorsal mane
  ctx.fillStyle = '#2B1D18';
  ctx.fillRect(x + 4, y + 2, 18, 4);
  // Dusty brown body
  ctx.fillStyle = '#5C4033';
  ctx.fillRect(x + 4, y + 5, 22, 10);

  // Head & curved ivory tusks
  ctx.fillStyle = '#160F1D';
  ctx.fillRect(x + 23, y + 6, 10, 10);
  ctx.fillStyle = '#5C4033';
  ctx.fillRect(x + 24, y + 7, 8, 8);
  // Snout
  ctx.fillStyle = '#8C5B4D';
  ctx.fillRect(x + 30, y + 10, 4, 4);
  // Curved ivory tusks
  ctx.fillStyle = '#FFF6E5';
  ctx.fillRect(x + 28, y + 8, 2, 4);
  ctx.fillRect(x + 30, y + 6, 2, 3);
  // Red eye
  ctx.fillStyle = '#E0243C';
  ctx.fillRect(x + 26, y + 8, 2, 2);

  // Hooves
  ctx.fillStyle = '#160F1D';
  ctx.fillRect(x + 4 + stride * 2, y + 17, 4, 5);
  ctx.fillRect(x + 20 - stride * 2, y + 17, 4, 5);
}
