import { LOGICAL_WIDTH, type SceneLayout, type TerraceRowLayout } from './constants';
import type { CropPatch, Invader } from './types';

function drawPixelMatrix(
  ctx: CanvasRenderingContext2D,
  rows: string[],
  palette: Record<string, string>,
  x: number,
  y: number,
  scale: number,
  flipX = false,
  flashWhite = false,
): void {
  const width = rows[0]?.length ?? 0;
  const startX = Math.round(x);
  const startY = Math.round(y);

  for (let r = 0; r < rows.length; r++) {
    const line = rows[r];
    for (let c = 0; c < line.length; c++) {
      const ch = line[c];
      if (ch === '.') continue;
      const color = flashWhite ? '#FFF6E5' : palette[ch];
      if (!color) continue;
      const drawCol = flipX ? width - 1 - c : c;
      ctx.fillStyle = color;
      ctx.fillRect(startX + drawCol * scale, startY + r * scale, scale, scale);
    }
  }
}

// ============================================================================
// CHUNKY 16-BIT INVADER MATRICES (rendered at scale=2 => 30–36px wide!)
// ============================================================================

const COW_PALETTE: Record<string, string> = {
  O: '#160F1D', // dark outline
  B: '#9A5833', // warm brown coat
  b: '#6E3B1F', // deep brown shading
  W: '#F8F1E5', // white patches
  w: '#D6CBB8', // cream shade
  P: '#EFA99A', // muzzle pink
  H: '#EFE2C4', // ivory horn
  E: '#160F1D', // eye
  N: '#F4B41A', // brass bell
};

const COW_WALK_A: string[] = [
  '...........OOO....',
  '..........OHHO....',
  '....OOOOOOBBBOOO..',
  '..OOBBBBBBBBBWBEO.',
  '.OBBWWWWBBBBBBBBPO',
  '.OBBWWWWBBBBBWBBPO',
  'OOBBBBBBBBBBBBNNO.',
  'O.OBBBBBWWWWBBBOO.',
  '..OBBBBBWWWWBBBO..',
  '..ObbbbOOOOObbbO..',
  '..OBBO......OBBO..',
  '..OBBO......OBBO..',
  '..ObbO......ObbO..',
  '..OOOO......OOOO..',
];

const COW_WALK_B: string[] = [
  '...........OOO....',
  '..........OHHO....',
  '....OOOOOOBBBOOO..',
  '..OOBBBBBBBBBWBEO.',
  '.OBBWWWWBBBBBBBBPO',
  '.OBBWWWWBBBBBWBBPO',
  'OOBBBBBBBBBBBBNNO.',
  'O.OBBBBBWWWWBBBOO.',
  '..OBBBBBWWWWBBBO..',
  '..ObbbbOOOOObbbO..',
  '...OBBO....OBBO...',
  '...OBBO....OBBO...',
  '..ObbO......ObbO..',
  '..OOOO......OOOO..',
];

const COW_MUNCH: string[] = [
  '..................',
  '....OOOOOO........',
  '..OOBBBBBBO..OOO..',
  '.OBBWWWWBBBOOHHO..',
  '.OBBWWWWBBBBBBWBO.',
  'OOBBBBBBBBBBBBBEO.',
  'O.OBBBBBWWWWBBBPO.',
  '..OBBBBBWWWWBBNPO.',
  '..ObbbbOOOOObbbO..',
  '..OBBO......OBBO..',
  '..OBBO......OBBO..',
  '..ObbO......ObbO..',
  '..OOOO......OOOO..',
  '..................',
];

const MONKEY_PALETTE: Record<string, string> = {
  O: '#160F1D',
  M: '#A86942', // warm russet fur
  m: '#734225', // shaded fur
  F: '#F4C8A8', // face & tummy
  f: '#D49E7B',
  E: '#160F1D',
};

const MONKEY_RUN_A: string[] = [
  '.OOOO..........',
  'OmmOO...OOOOO..',
  'O..mO..OMMMMFO.',
  '...mO.OMMFFEMO.',
  '...mO.OMMFFFMO.',
  '...OOOOOFFFFO..',
  '..OMMMMMfFFMO..',
  '..OMMMMmMMMO...',
  '...OmmO..OmO...',
  '..OmMO....OMmO.',
  '.OmO.......OmO.',
  '.OOO.......OOO.',
];

const MONKEY_RUN_B: string[] = [
  '..OOOO.........',
  '.OmmOO...OOOOO.',
  '.O..mO..OMMMMFO',
  '....mO.OMMFFEMO',
  '....mO.OMMFFFMO',
  '....OOOOOFFFFO.',
  '..OMMMMMfFFMO..',
  '..OMMMMmMMMO...',
  '...OmmO..OmO...',
  '....OmO..OmO...',
  '...OmO...OmO...',
  '...OOO...OOO...',
];

const BOAR_PALETTE: Record<string, string> = {
  O: '#160F1D',
  K: '#45393F', // dark hide
  k: '#2A2126', // bristled ridge
  S: '#66565C', // fur highlight
  T: '#FFF6E5', // ivory tusks
  P: '#DC7F77', // snout
  E: '#E63946', // red eye
};

const BOAR_CHARGE_A: string[] = [
  '...OOOOOOOOOO....',
  '..OkkkkkkkkkkO...',
  '.OKKSSSSSSSSSKO..',
  'OKKKKSSSSSSKKKEO.',
  'OKKKKKKKKKKKKKKPO',
  '.OKKKKKKKKKKTKPPO',
  '.OKKKKKKKKKTTTOO.',
  '..OkkkOOOOOkkkO..',
  '..OKkO.....OKkO..',
  '.OKkO.......OKkO.',
  '.OOO.........OOO.',
];

const BOAR_CHARGE_B: string[] = [
  '...OOOOOOOOOO....',
  '..OkkkkkkkkkkO...',
  '.OKKSSSSSSSSSKO..',
  'OKKKKSSSSSSKKKEO.',
  'OKKKKKKKKKKKKKKPO',
  '.OKKKKKKKKKKTKPPO',
  '.OKKKKKKKKKTTTOO.',
  '..OkkkOOOOOkkkO..',
  '...OKkO...OKkO...',
  '...OKkO...OKkO...',
  '...OOO.....OOO...',
];

const CHAPPAL_PALETTE: Record<string, string> = {
  O: '#160F1D',
  B: '#2563EB',
  W: '#F8FAFC',
  S: '#CBD5E1',
};

const CHAPPAL_SPRITE: string[] = [
  '..OOOOOOOOOO..',
  '.OWWWWWWWWWWO.',
  'OWWBBBBBBBBWWO',
  'OWWBBSSSSBBWWO',
  'OWWBBWWWWBBWWO',
  '.OBBBBBBBBBBO.',
  '..OOOOOOOOOO..',
];

// ============================================================================
// SKY (PIXEL DITHERED), HIMALAYAN PEAKS & LAYERED DEODAR PINES
// ============================================================================

export function drawSkyAndPeaks(
  ctx: CanvasRenderingContext2D,
  layout: SceneLayout,
  timeMs: number,
): void {
  const { skyTop, skyHeight, wallTopY } = layout;

  // 4-band sky blue with 2x2 Bayer checkerboard pixel dithering at seams
  const b1 = Math.round(skyHeight * 0.28);
  const b2 = Math.round(skyHeight * 0.56);
  const b3 = Math.round(skyHeight * 0.80);

  ctx.fillStyle = '#1E4D8C';
  ctx.fillRect(0, skyTop, LOGICAL_WIDTH, b1);

  ctx.fillStyle = '#2F6FB8';
  ctx.fillRect(0, skyTop + b1, LOGICAL_WIDTH, b2 - b1);

  ctx.fillStyle = '#5697D8';
  ctx.fillRect(0, skyTop + b2, LOGICAL_WIDTH, b3 - b2);

  ctx.fillStyle = '#93C6F2';
  ctx.fillRect(0, skyTop + b3, LOGICAL_WIDTH, skyHeight - b3);

  const ditherSeam = (y: number, lowerColor: string, upperColor: string) => {
    ctx.fillStyle = lowerColor;
    for (let x = 0; x < LOGICAL_WIDTH; x += 4) {
      ctx.fillRect(x, y - 2, 2, 2);
    }
    ctx.fillStyle = upperColor;
    for (let x = 2; x < LOGICAL_WIDTH; x += 4) {
      ctx.fillRect(x, y, 2, 2);
    }
  };
  ditherSeam(skyTop + b1, '#2F6FB8', '#1E4D8C');
  ditherSeam(skyTop + b2, '#5697D8', '#2F6FB8');
  ditherSeam(skyTop + b3, '#93C6F2', '#5697D8');

  // Drifting pixel clouds
  const drift = Math.floor(timeMs * 0.007);
  drawPixelCloud(ctx, ((34 + drift) % (LOGICAL_WIDTH + 60)) - 30, skyTop + 10, 32);
  drawPixelCloud(ctx, ((185 + Math.floor(drift * 0.65)) % (LOGICAL_WIDTH + 60)) - 30, skyTop + 22, 24);

  // Fuller snow-capped Himalayan peaks with crisp glacier blue shadow faces
  const peakBaseY = wallTopY;
  const maxPeakH = Math.round(skyHeight * 0.86);

  const peaks = [
    { cx: 28, halfW: 52, h: maxPeakH * 0.78 },
    { cx: 92, halfW: 64, h: maxPeakH * 0.98 },
    { cx: 164, halfW: 58, h: maxPeakH * 0.85 },
    { cx: 236, halfW: 66, h: maxPeakH },
    { cx: 300, halfW: 54, h: maxPeakH * 0.80 },
  ];

  for (const p of peaks) {
    const topY = Math.round(peakBaseY - p.h);

    // Sunlit slate face (left)
    ctx.fillStyle = '#6D8DB3';
    ctx.beginPath();
    ctx.moveTo(p.cx - p.halfW, peakBaseY);
    ctx.lineTo(p.cx, topY);
    ctx.lineTo(p.cx + p.halfW, peakBaseY);
    ctx.closePath();
    ctx.fill();

    // Deep blue shadow face (right)
    ctx.fillStyle = '#3E5B82';
    ctx.beginPath();
    ctx.moveTo(p.cx, topY);
    ctx.lineTo(p.cx + p.halfW, peakBaseY);
    ctx.lineTo(p.cx + Math.round(p.halfW * 0.06), peakBaseY);
    ctx.closePath();
    ctx.fill();

    // Snow cap: bright white left + glacier blue right
    const snowH = Math.round(p.h * 0.48);
    const snowW = Math.round(p.halfW * 0.46);
    ctx.fillStyle = '#F8FBFF';
    ctx.beginPath();
    ctx.moveTo(p.cx, topY);
    ctx.lineTo(p.cx - snowW, topY + snowH);
    ctx.lineTo(p.cx - Math.round(snowW * 0.4), topY + snowH - 4);
    ctx.lineTo(p.cx - Math.round(snowW * 0.08), topY + snowH + 3);
    ctx.lineTo(p.cx + Math.round(snowW * 0.14), topY + snowH - 3);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#9BC2E8';
    ctx.beginPath();
    ctx.moveTo(p.cx, topY);
    ctx.lineTo(p.cx + Math.round(snowW * 0.14), topY + snowH - 3);
    ctx.lineTo(p.cx + snowW, topY + snowH);
    ctx.closePath();
    ctx.fill();
  }

  // Green foothills ridge + 2 layered pine silhouettes of varying heights
  const hillH = Math.round(skyHeight * 0.28);
  ctx.fillStyle = '#3B6E47';
  ctx.fillRect(0, wallTopY - hillH, LOGICAL_WIDTH, hillH);
  ctx.fillStyle = '#2B5438';
  ctx.fillRect(0, wallTopY - Math.round(hillH * 0.55), LOGICAL_WIDTH, Math.round(hillH * 0.55));

  const pineH = Math.round(skyHeight * 0.42);
  for (let x = -4; x < LOGICAL_WIDTH + 10; x += 13) {
    const varH = pineH + ((x * 11) % 9) - 4;
    drawDeodarPine(ctx, x + 6, wallTopY - 2, varH, '#1B3B2B');
  }
  for (let x = 3; x < LOGICAL_WIDTH + 10; x += 16) {
    const varH = Math.round(pineH * 0.78) + ((x * 7) % 8) - 3;
    drawDeodarPine(ctx, x + 5, wallTopY, varH, '#2D5E40');
  }
}

function drawPixelCloud(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
): void {
  const rx = Math.round(x);
  const ry = Math.round(y);
  ctx.fillStyle = '#F8FBFF';
  ctx.fillRect(rx + 5, ry, w - 10, 4);
  ctx.fillRect(rx, ry + 3, w, 5);
  ctx.fillStyle = '#C9E1F8';
  ctx.fillRect(rx + 2, ry + 7, w - 4, 2);
}

function drawDeodarPine(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  h: number,
  color: string,
): void {
  ctx.fillStyle = color;
  for (let t = 0; t < 3; t++) {
    const tierTop = Math.round(baseY - h + (t * h) / 3.3);
    const tierBot = Math.round(baseY - (2 - t) * (h * 0.22));
    const halfW = 3 + t * 2;
    ctx.beginPath();
    ctx.moveTo(cx, tierTop);
    ctx.lineTo(cx - halfW, tierBot);
    ctx.lineTo(cx + halfW, tierBot);
    ctx.closePath();
    ctx.fill();
  }
}

// ============================================================================
// STEPPED, IRREGULAR DRY-STONE PUISTA WALL
// ============================================================================

const COPING_STONES = [18, 14, 22, 16, 20, 15, 24, 17, 19, 14, 21, 18, 16, 22, 15, 20, 18, 15];
const MID_STONES = [22, 15, 25, 13, 19, 24, 16, 21, 14, 23, 17, 20, 15, 22, 18, 14, 26];
const BASE_BOULDERS = [26, 20, 28, 18, 24, 22, 27, 19, 25, 21, 23, 24, 20, 25];

export function drawPuistaWall(
  ctx: CanvasRenderingContext2D,
  layout: SceneLayout,
): void {
  const { wallTopY, wallHeight } = layout;

  // Deep dry-stone crevice mortar
  ctx.fillStyle = '#231F1B';
  ctx.fillRect(0, wallTopY, LOGICAL_WIDTH, wallHeight);

  // Course 1: Stepped uneven top coping stones
  const stoneColors = ['#7D766B', '#6B655B', '#8B8376', '#5F5950'];
  let cx = 0;
  let idx = 0;
  while (cx < LOGICAL_WIDTH) {
    const w = COPING_STONES[idx % COPING_STONES.length];
    const stepOffset = idx % 3 === 0 ? -1 : idx % 3 === 1 ? 0 : 1;
    const h = 7;
    const sy = wallTopY + stepOffset;
    const sw = Math.min(w - 1, LOGICAL_WIDTH - cx);
    drawRoundedStone(ctx, cx, sy, sw, h, stoneColors[idx % stoneColors.length], '#A39B8D', '#47423B');
    cx += w;
    idx++;
  }

  // Course 2: Irregular middle dry-stone blocks
  cx = -6;
  idx = 0;
  while (cx < LOGICAL_WIDTH) {
    const w = MID_STONES[idx % MID_STONES.length];
    const h = idx % 2 === 0 ? 9 : 8;
    const sy = wallTopY + 8;
    const sx = Math.max(0, cx);
    const sw = Math.min(w - 1, LOGICAL_WIDTH - sx);
    if (sw > 3) {
      drawRoundedStone(ctx, sx, sy, sw, h, stoneColors[(idx + 1) % stoneColors.length], '#8E877A', '#3D3932');
    }
    cx += w;
    idx++;
  }

  // Course 3: Darker heavy base boulders
  cx = 0;
  idx = 0;
  const baseTop = wallTopY + 18;
  const baseH = Math.max(6, wallTopY + wallHeight - baseTop);
  const darkStones = ['#504A42', '#443F38', '#5B554B', '#3E3A33'];
  while (cx < LOGICAL_WIDTH) {
    const w = BASE_BOULDERS[idx % BASE_BOULDERS.length];
    const sw = Math.min(w - 1, LOGICAL_WIDTH - cx);
    drawRoundedStone(ctx, cx, baseTop, sw, baseH, darkStones[idx % darkStones.length], '#6E685E', '#2A2622');
    cx += w;
    idx++;
  }

  // Grass blades & moss poking from crevices
  for (let x = 14; x < LOGICAL_WIDTH - 8; x += 38) {
    ctx.fillStyle = '#3E6E47';
    ctx.fillRect(x, wallTopY + 7, 5, 3);
    ctx.fillStyle = '#6DA34D';
    ctx.fillRect(x + 1, wallTopY + 5, 2, 3);
    ctx.fillRect(x + 4, wallTopY + 6, 1, 2);
  }
  for (let x = 32; x < LOGICAL_WIDTH - 8; x += 48) {
    ctx.fillStyle = '#4A7C59';
    ctx.fillRect(x, wallTopY + 16, 4, 3);
    ctx.fillStyle = '#72B043';
    ctx.fillRect(x + 1, wallTopY + 15, 2, 2);
  }

  // Dark AO shadow cast beneath the puista wall onto Terrace 1
  ctx.fillStyle = 'rgba(22, 12, 6, 0.45)';
  ctx.fillRect(0, wallTopY + wallHeight, LOGICAL_WIDTH, 4);
}

function drawRoundedStone(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  highlight: string,
  shade: string,
): void {
  if (w < 4 || h < 4) return;
  ctx.fillStyle = fill;
  ctx.fillRect(x + 1, y, w - 2, h);
  ctx.fillRect(x, y + 1, w, h - 2);
  // Top highlight
  ctx.fillStyle = highlight;
  ctx.fillRect(x + 1, y, w - 3, 2);
  // Bottom shadow edge
  ctx.fillStyle = shade;
  ctx.fillRect(x + 1, y + h - 2, w - 2, 2);
}

// ============================================================================
// LUSH DENSE TERRACES & PIXEL-ART CROPS
// ============================================================================

const ROW_PALETTES = [
  { soil: '#563D22', soilShade: '#422D17', grassTop: '#568B46', grassLight: '#76B947', wallTop: '#7B4E2A', wallBody: '#5B371C', wallDark: '#3A210F' },
  { soil: '#4C3920', soilShade: '#3B2B16', grassTop: '#4A7C59', grassLight: '#6EB34B', wallTop: '#744827', wallBody: '#543218', wallDark: '#351D0C' },
  { soil: '#533B21', soilShade: '#3F2B16', grassTop: '#518548', grassLight: '#74B749', wallTop: '#784B28', wallBody: '#58351A', wallDark: '#38200E' },
  { soil: '#4C351E', soilShade: '#392613', grassTop: '#48794D', grassLight: '#68AC46', wallTop: '#704525', wallBody: '#503017', wallDark: '#311B0B' },
] as const;

export function drawTerraceRow(
  ctx: CanvasRenderingContext2D,
  row: TerraceRowLayout,
  highlighted: boolean,
): void {
  const pal = ROW_PALETTES[row.index % ROW_PALETTES.length];
  const soilH = row.soilBottom - row.top;

  // Back grass & clover border at top of terrace
  ctx.fillStyle = pal.grassTop;
  ctx.fillRect(0, row.top, LOGICAL_WIDTH, 7);
  ctx.fillStyle = pal.grassLight;
  for (let x = 2; x < LOGICAL_WIDTH; x += 10) {
    ctx.fillRect(x, row.top + 2, 4, 2);
  }

  // Dark AO shadow directly under the wall above
  ctx.fillStyle = 'rgba(20, 10, 4, 0.42)';
  ctx.fillRect(0, row.top, LOGICAL_WIDTH, 4);

  // Cultivated soil bed
  ctx.fillStyle = pal.soil;
  ctx.fillRect(0, row.top + 7, LOGICAL_WIDTH, soilH - 7);

  // Tilled furrow lines + dense soil texture
  ctx.fillStyle = pal.soilShade;
  ctx.fillRect(0, row.groundY - 4, LOGICAL_WIDTH, 2);
  ctx.fillRect(0, row.groundY + 1, LOGICAL_WIDTH, 3);
  for (let x = 6 + row.index * 5; x < LOGICAL_WIDTH; x += 18) {
    ctx.fillRect(x, row.top + 14, 5, 2);
  }

  // Chappal sweep highlight
  if (highlighted) {
    ctx.fillStyle = 'rgba(244, 180, 26, 0.25)';
    ctx.fillRect(0, row.top, LOGICAL_WIDTH, soilH);
  }

  // Chunky textured earthen brown terrace wall at bottom of row
  const wy = row.soilBottom;
  const wh = row.wallRimHeight;

  // Top overhanging grass lip
  ctx.fillStyle = pal.grassTop;
  ctx.fillRect(0, wy - 2, LOGICAL_WIDTH, 4);
  ctx.fillStyle = pal.grassLight;
  for (let x = 4; x < LOGICAL_WIDTH; x += 12) {
    ctx.fillRect(x, wy - 2, 5, 2);
    // Overhanging grass tufts draping over earthen wall
    ctx.fillStyle = '#2F5736';
    ctx.fillRect(x + 1, wy + 2, 3, 3);
    ctx.fillStyle = pal.grassLight;
  }

  // Textured earthen brown wall body
  ctx.fillStyle = pal.wallTop;
  ctx.fillRect(0, wy + 2, LOGICAL_WIDTH, 3);
  ctx.fillStyle = pal.wallBody;
  ctx.fillRect(0, wy + 5, LOGICAL_WIDTH, Math.max(2, wh - 7));
  ctx.fillStyle = pal.wallDark;
  ctx.fillRect(0, row.bottom - 2, LOGICAL_WIDTH, 2);

  // Mud clods, cracks & embedded pebbles along earthen wall
  for (let x = 6 + row.index * 7; x < LOGICAL_WIDTH - 4; x += 22) {
    ctx.fillStyle = pal.wallDark;
    ctx.fillRect(x, wy + 4, 2, Math.max(3, wh - 6));
    ctx.fillStyle = '#7C7469';
    ctx.fillRect(x + 7, wy + 6, 5, 3);
    ctx.fillStyle = '#9C9486';
    ctx.fillRect(x + 8, wy + 6, 3, 1);
  }
}

export function drawCropPatch(
  ctx: CanvasRenderingContext2D,
  patch: CropPatch,
  row: TerraceRowLayout,
  timeMs: number,
  isBeingMunched: boolean,
): void {
  const sway = Math.round(Math.sin(timeMs * 0.0032 + patch.id * 0.9) * 1.3);
  const shakeX = patch.shakeTimer > 0 ? Math.round(Math.sin(timeMs * 0.09) * 2) : 0;
  const cx = Math.round(patch.x) + shakeX;
  const baseY = row.groundY + 2;

  if (patch.hp <= 0) {
    // Trampled dirt & chewed stub
    ctx.fillStyle = '#332010';
    ctx.fillRect(cx - 10, baseY - 3, 20, 4);
    ctx.fillStyle = '#6B512D';
    ctx.fillRect(cx - 6, baseY - 6, 3, 4);
    ctx.fillRect(cx + 3, baseY - 5, 3, 3);
    return;
  }

  if (isBeingMunched) {
    const pulse = Math.floor(timeMs / 130) % 2 === 0;
    ctx.fillStyle = pulse ? 'rgba(224, 36, 60, 0.38)' : 'rgba(217, 119, 6, 0.28)';
    ctx.fillRect(cx - 14, baseY - 24, 28, 26);
  }

  if (patch.regrowFlashTimer > 0) {
    ctx.fillStyle = 'rgba(114, 176, 67, 0.45)';
    ctx.fillRect(cx - 14, baseY - 24, 28, 26);
  }

  // Shaded soil ellipse directly underneath plant cluster
  ctx.fillStyle = '#2B1B0D';
  ctx.fillRect(cx - 12, baseY - 1, 24, 3);

  const nibbled = patch.hp < patch.maxHp;

  switch (patch.kind) {
    case 'mandua': {
      // Row 1: Dense swaying golden Mandua / millet clusters with dark brown outlines
      const offsets = nibbled ? [-7, 0, 7] : [-11, -5, 0, 5, 11];
      for (let i = 0; i < offsets.length; i++) {
        const sx = cx + offsets[i];
        const h = (nibbled ? 15 : 22 + (i % 2) * 3);
        // Dark outline stalk
        ctx.fillStyle = '#2B1B0E';
        ctx.fillRect(sx - 1, baseY - h - 1, 4, h + 1);
        // Green-gold stalk
        ctx.fillStyle = '#6B8E35';
        ctx.fillRect(sx, baseY - h, 2, h);
        // Side leaf blades
        ctx.fillStyle = '#4A7C59';
        ctx.fillRect(sx - 3, baseY - Math.round(h * 0.52), 3, 2);
        ctx.fillRect(sx + 2, baseY - Math.round(h * 0.36), 3, 2);
        // Drooping golden-amber finger-millet ear with outline
        const hx = sx + sway - 2;
        const hy = baseY - h - 5;
        ctx.fillStyle = '#3B220C';
        ctx.fillRect(hx - 1, hy - 1, 7, 7);
        ctx.fillStyle = '#D97706';
        ctx.fillRect(hx, hy, 5, 5);
        ctx.fillStyle = '#F4B41A';
        ctx.fillRect(hx + 1, hy, 3, 3);
        ctx.fillStyle = '#FEF08A';
        ctx.fillRect(hx + 1, hy, 2, 1);
      }
      break;
    }

    case 'saag': {
      // Row 2: Thick overlapping leafy Lai / Saag rosettes
      const clusters = nibbled ? [-5, 5] : [-9, -3, 3, 9];
      for (let i = 0; i < clusters.length; i++) {
        const sx = cx + clusters[i];
        const h = (nibbled ? 12 : 16 + (i % 2) * 3);
        // Dark brown-green outline
        ctx.fillStyle = '#172E1C';
        ctx.fillRect(sx - 6, baseY - h - 1, 12, h + 1);
        // Deep leafy base
        ctx.fillStyle = '#255233';
        ctx.fillRect(sx - 5, baseY - h + 2, 10, h - 2);
        // Scalloped broad emerald leaves
        ctx.fillStyle = '#4A7C59';
        ctx.fillRect(sx - 5 + sway, baseY - h, 5, h - 3);
        ctx.fillRect(sx + sway, baseY - h - 1, 5, h - 2);
        // Bright chartreuse highlights & leaf veins
        ctx.fillStyle = '#84CC16';
        ctx.fillRect(sx - 3 + sway, baseY - h + 1, 2, 5);
        ctx.fillRect(sx + 1 + sway, baseY - h, 3, 4);
        ctx.fillStyle = '#BEF264';
        ctx.fillRect(sx + 1 + sway, baseY - h + 1, 2, 2);
      }
      break;
    }

    case 'veg': {
      // Row 3: Rounded green cabbages + bright orange ribbed pumpkins
      if (patch.variant % 2 === 0) {
        const xs = nibbled ? [0] : [-7, 7];
        for (const ox of xs) {
          const sx = cx + ox;
          // Dark outline
          ctx.fillStyle = '#1B2E1E';
          ctx.fillRect(sx - 9, baseY - 14, 18, 14);
          // Outer curly dark leaves
          ctx.fillStyle = '#2D5E40';
          ctx.fillRect(sx - 8, baseY - 11, 16, 11);
          // Rounded cabbage head
          ctx.fillStyle = '#4ADE80';
          ctx.fillRect(sx - 6, baseY - 13, 12, 11);
          ctx.fillStyle = '#86EFAC';
          ctx.fillRect(sx - 4, baseY - 12, 8, 6);
          ctx.fillStyle = '#DCFCE7';
          ctx.fillRect(sx - 2, baseY - 11, 3, 3);
          ctx.fillStyle = '#2D5E40';
          ctx.fillRect(sx, baseY - 10, 1, 6);
        }
      } else {
        // Curling green vine
        ctx.fillStyle = '#1E3A24';
        ctx.fillRect(cx - 13, baseY - 4, 26, 4);
        ctx.fillStyle = '#4A7C59';
        ctx.fillRect(cx - 12, baseY - 3, 24, 2);
        if (!nibbled) {
          ctx.fillStyle = '#6DA34D';
          ctx.fillRect(cx - 11, baseY - 8, 5, 4);
          ctx.fillRect(cx + 7, baseY - 7, 4, 4);
        }
        const pw = nibbled ? 14 : 20;
        const ph = nibbled ? 12 : 16;
        const px = cx - Math.round(pw / 2);
        const py = baseY - ph;
        // Dark brown outline
        ctx.fillStyle = '#3B1808';
        ctx.fillRect(px - 1, py - 1, pw + 2, ph + 1);
        // Deep orange ribs
        ctx.fillStyle = '#C2410C';
        ctx.fillRect(px, py + 1, pw, ph - 1);
        // Bright orange lobes
        ctx.fillStyle = '#F97316';
        ctx.fillRect(px + 2, py + 1, pw - 4, ph - 2);
        // Rib lines
        ctx.fillStyle = '#9A3412';
        ctx.fillRect(cx - 4, py + 2, 1, ph - 3);
        ctx.fillRect(cx + 3, py + 2, 1, ph - 3);
        // Warm highlight
        ctx.fillStyle = '#FDBA74';
        ctx.fillRect(cx - 2, py + 2, 4, ph - 5);
        // Green stem
        ctx.fillStyle = '#1B3B2B';
        ctx.fillRect(cx - 2, py - 4, 4, 4);
        ctx.fillStyle = '#4A7C59';
        ctx.fillRect(cx - 1, py - 3, 2, 3);
      }
      break;
    }

    case 'jhangora': {
      // Row 4: Tall lush Jhangora / Bhatt stalks
      const offsets = nibbled ? [-6, 1, 7] : [-11, -5, 0, 5, 11];
      for (let i = 0; i < offsets.length; i++) {
        const sx = cx + offsets[i];
        const h = (nibbled ? 18 : 25 + (i % 2) * 3);
        // Dark outline
        ctx.fillStyle = '#1E2E18';
        ctx.fillRect(sx - 1, baseY - h - 1, 4, h + 1);
        // Lush green stalk
        ctx.fillStyle = '#4A7C59';
        ctx.fillRect(sx, baseY - h, 2, h);
        // Broad leaf blades
        ctx.fillStyle = '#72B043';
        ctx.fillRect(sx - 4, baseY - Math.round(h * 0.56), 4, 2);
        ctx.fillRect(sx + 2, baseY - Math.round(h * 0.34), 4, 2);
        // Cream-gold feathery Jhangora tassel / Bhatt pods
        const tx = sx + sway - 1;
        const ty = baseY - h - 6;
        ctx.fillStyle = '#3B2814';
        ctx.fillRect(tx - 1, ty - 1, 5, 7);
        ctx.fillStyle = '#E8D5A7';
        ctx.fillRect(tx, ty, 3, 6);
        ctx.fillStyle = '#FFF6E5';
        ctx.fillRect(tx + 1, ty, 2, 3);
      }
      break;
    }
  }
}

// ============================================================================
// INVADERS, DANDA & CHAPPAL RENDERING
// ============================================================================

export function getInvaderY(
  inv: Invader,
  layout: SceneLayout,
): number {
  const { spriteScale, rows } = layout;
  const fromY = rows[inv.fromRow]?.groundY ?? rows[0].groundY;
  const toY = rows[inv.toRow]?.groundY ?? fromY;

  let baseGroundY = toY;
  let arcOffset = 0;
  if (inv.behavior === 'hop' && inv.hopDuration > 0) {
    const t = Math.min(1, Math.max(0, inv.hopProgress / inv.hopDuration));
    baseGroundY = fromY + (toY - fromY) * t;
    arcOffset = -Math.sin(t * Math.PI) * 30;
  } else {
    baseGroundY = rows[inv.row]?.groundY ?? fromY;
  }

  const heightPx =
    inv.kind === 'cow'
      ? 14 * spriteScale
      : inv.kind === 'monkey'
        ? 12 * spriteScale
        : 11 * spriteScale;

  return Math.round(baseGroundY - heightPx + arcOffset);
}

export function drawInvader(
  ctx: CanvasRenderingContext2D,
  inv: Invader,
  layout: SceneLayout,
  timeMs: number,
): void {
  const scale = layout.spriteScale;
  const munchBob =
    inv.behavior === 'munch' ? Math.round(Math.abs(Math.sin(timeMs * 0.014)) * 2) : 0;
  const y = getInvaderY(inv, layout) + munchBob;
  const flashWhite = inv.hitFlashTimer > 0 && Math.floor(timeMs / 45) % 2 === 0;
  const flipX = inv.dir === -1;
  const animStep = Math.floor((timeMs + inv.animSeed * 120) / 140) % 2;

  let width = 36;
  let matrix = COW_WALK_A;
  let palette = COW_PALETTE;

  if (inv.kind === 'cow') {
    width = 18 * scale;
    palette = COW_PALETTE;
    matrix =
      inv.behavior === 'munch'
        ? COW_MUNCH
        : animStep === 0
          ? COW_WALK_A
          : COW_WALK_B;
  } else if (inv.kind === 'monkey') {
    width = 15 * scale;
    palette = MONKEY_PALETTE;
    matrix = animStep === 0 ? MONKEY_RUN_A : MONKEY_RUN_B;
  } else {
    width = 17 * scale;
    palette = BOAR_PALETTE;
    matrix = animStep === 0 ? BOAR_CHARGE_A : BOAR_CHARGE_B;
  }

  const drawX = Math.round(inv.x - width / 2);

  // Ground shadow
  ctx.fillStyle = 'rgba(22, 15, 29, 0.36)';
  ctx.fillRect(
    drawX + 4,
    y + (matrix.length - 1) * scale - munchBob,
    width - 8,
    4,
  );

  // Boar charge dust puffs
  if (inv.kind === 'boar' && (inv.behavior === 'enter' || inv.behavior === 'charge-warn')) {
    const dustX = inv.dir === 1 ? drawX - 8 : drawX + width + 2;
    ctx.fillStyle = 'rgba(239, 233, 222, 0.55)';
    ctx.fillRect(dustX, y + 14, 6, 5);
    ctx.fillRect(dustX - inv.dir * 6, y + 11, 4, 4);
  }

  drawPixelMatrix(ctx, matrix, palette, drawX, y, scale, flipX, flashWhite);

  // Snatched loot bundle carried by monkey
  if (inv.kind === 'monkey' && inv.carryingLoot) {
    const lootX = inv.dir === 1 ? drawX + width - 6 : drawX - 4;
    const lootY = y + 6;
    ctx.fillStyle = '#160F1D';
    ctx.fillRect(lootX - 1, lootY - 1, 10, 8);
    ctx.fillStyle = '#4A7C59';
    ctx.fillRect(lootX, lootY, 8, 6);
    ctx.fillStyle = '#E0243C';
    ctx.fillRect(lootX + 2, lootY + 2, 4, 4);
  }

  // Boar charge telegraph exclamation mark
  if (inv.behavior === 'charge-warn') {
    const blink = Math.floor(timeMs / 90) % 2 === 0;
    ctx.fillStyle = '#160F1D';
    ctx.fillRect(Math.round(inv.x) - 3, y - 16, 6, 13);
    ctx.fillStyle = blink ? '#F4B41A' : '#E0243C';
    ctx.fillRect(Math.round(inv.x) - 2, y - 15, 4, 7);
    ctx.fillRect(Math.round(inv.x) - 2, y - 6, 4, 2);
  }

  // Thin crisp HP bar ONLY shown after taking damage (never clutters untouched animals)
  if (inv.behavior !== 'flee' && inv.hp < inv.maxHp && inv.hp > 0) {
    const barW = 20;
    const bx = Math.round(inv.x - barW / 2);
    const by = y - 6;
    ctx.fillStyle = '#160F1D';
    ctx.fillRect(bx - 1, by - 1, barW + 2, 4);
    const fillW = Math.max(2, Math.round((barW * inv.hp) / inv.maxHp));
    ctx.fillStyle = '#F4B41A';
    ctx.fillRect(bx, by, fillW, 2);
  }

  // Subtle thin munch progress bar when actively eating crops
  if (inv.behavior === 'munch' && inv.munchDuration > 0) {
    const ratio = Math.min(1, inv.munchTimer / inv.munchDuration);
    const barW = 20;
    const bx = Math.round(inv.x - barW / 2);
    const by = inv.hp < inv.maxHp ? y - 11 : y - 6;
    ctx.fillStyle = '#160F1D';
    ctx.fillRect(bx - 1, by - 1, barW + 2, 4);
    ctx.fillStyle = ratio > 0.65 ? '#E0243C' : '#D97706';
    ctx.fillRect(bx, by, Math.max(2, Math.round(barW * ratio)), 2);
  }
}

export function drawDanda(
  ctx: CanvasRenderingContext2D,
  didaCenterX: number,
  didaTopY: number,
  pixelSize: 2,
  facingLeft: boolean,
  swingTimer: number,
): void {
  const dir = facingLeft ? -1 : 1;
  const handX = Math.round(didaCenterX + dir * (6 * pixelSize));
  const handY = Math.round(didaTopY + 12 * pixelSize);

  const swingRatio = swingTimer > 0 ? Math.min(1, swingTimer / 0.2) : 0;
  const baseAngle = facingLeft ? -Math.PI * 0.72 : -Math.PI * 0.28;
  const swingDelta = facingLeft ? -swingRatio * 1.15 : swingRatio * 1.15;
  const angle = baseAngle + swingDelta;
  const len = 15 * pixelSize;

  const tipX = Math.round(handX + Math.cos(angle) * len);
  const tipY = Math.round(handY + Math.sin(angle) * len);

  // Dark pixel outline
  ctx.strokeStyle = '#160F1D';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(handX, handY);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();

  // Oak/bamboo wood body
  ctx.strokeStyle = '#9C6234';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(handX, handY);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();

  // Warm wood highlight
  ctx.strokeStyle = '#D99B66';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(handX, handY - 1);
  ctx.lineTo(tipX, tipY - 1);
  ctx.stroke();
}

export function drawPebble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
): void {
  const rx = Math.round(x);
  const ry = Math.round(y);
  ctx.fillStyle = '#160F1D';
  ctx.fillRect(rx - 4, ry - 4, 8, 8);
  ctx.fillStyle = '#9CA3AF';
  ctx.fillRect(rx - 3, ry - 3, 6, 6);
  ctx.fillStyle = '#F3F4F6';
  ctx.fillRect(rx - 2, ry - 2, 3, 2);
}

export function drawSpinningChappal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rotation: number,
): void {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.rotate(rotation);
  const scale = 2;
  const w = 14 * scale;
  const h = 7 * scale;
  drawPixelMatrix(ctx, CHAPPAL_SPRITE, CHAPPAL_PALETTE, -w / 2, -h / 2, scale, false, false);
  ctx.restore();
}
