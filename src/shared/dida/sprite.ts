import { DIDA_THEME } from './theme';

export type DidaAnimState =
  | 'idle'
  | 'run'
  | 'jump'
  | 'fall'
  | 'hurt'
  | 'ski'
  | 'ski-left'
  | 'ski-right'
  | 'climb-up'
  | 'climb-fall'
  | 'sprint'
  | 'stumble';

export const DIDA_GRID_WIDTH = 16;
export const DIDA_GRID_HEIGHT = 20;

const PALETTE: Record<string, string> = {
  '.': '', // transparent
  O: DIDA_THEME.outline,
  T: DIDA_THEME.topiMain,
  G: DIDA_THEME.topiBand,
  R: DIDA_THEME.topiTrim,
  H: DIDA_THEME.hair,
  S: DIDA_THEME.skin,
  s: DIDA_THEME.skinShade,
  E: DIDA_THEME.eye,
  K: DIDA_THEME.kurta,
  k: DIDA_THEME.kurtaShade,
  V: DIDA_THEME.sadri,
  r: DIDA_THEME.sadriTrim,
  B: DIDA_THEME.kandi,
  b: DIDA_THEME.kandiDark,
  L: DIDA_THEME.kandiRim,
  F: DIDA_THEME.kafalRed,
  f: DIDA_THEME.kafalHighlight,
  P: DIDA_THEME.trousers,
  Z: DIDA_THEME.boots,
};

/**
 * 16x20 pixel-art frames for Dida facing right, wearing a Pahadi Topi,
 * woolen Sadri waistcoat, and a woven Kandi basket filled with Kafal berries.
 */
const FRAME_IDLE_A: string[] = [
  '.....OOOOOO.....',
  '....OTTTTTTO....',
  '...OTTRRRRRO....',
  '...OGGGGGGGGO...',
  '...OOOOOOOOOO...',
  '...OHHSSSSSSSO..',
  '...OHSSESESSSO..',
  '...OOHSHHHHSSO..',
  '....OSSSSsSSO...',
  '.OOO.OOOOOOO....',
  'OLBLOVVVVKKVO...',
  'OBFBOOVrVVKKO...',
  'OBbBOVVVVVSSO...',
  'OBBBOOVVVVOO....',
  '.OOOBOVVVVO.....',
  '....OOVVVVO.....',
  '....OPPPOPPO....',
  '....OPPOOPPO....',
  '....OZZOOZZO....',
  '....OOO..OOO....',
];

const FRAME_IDLE_B: string[] = [
  '................',
  '.....OOOOOO.....',
  '....OTTTTTTO....',
  '...OTTRRRRRO....',
  '...OGGGGGGGGO...',
  '...OOOOOOOOOO...',
  '...OHHSSSSSSSO..',
  '...OHSSESESSSO..',
  '...OOHSHHHHSSO..',
  '....OSSSSsSSO...',
  '.OOO.OOOOOOO....',
  'OLBLOVVVVKKVO...',
  'OBFBOOVrVVKKO...',
  'OBbBOVVVVVSSO...',
  'OBBBOOVVVVOO....',
  '.OOOBOVVVVO.....',
  '....OOVVVVO.....',
  '....OPPPOPPO....',
  '....OPPOOPPO....',
  '....OZZOOZZO....',
];

const FRAME_RUN_1: string[] = [
  '.....OOOOOO.....',
  '....OTTTTTTO....',
  '...OTTRRRRRO....',
  '...OGGGGGGGGO...',
  '...OOOOOOOOOO...',
  '...OHHSSSSSSSO..',
  '...OHSSESESSSO..',
  '...OOHSHHHHSSO..',
  '....OSSSSsSSO...',
  '.OOO.OOOOOOO....',
  'OLBLOVVVKKKVO...',
  'OBFBOOVrVVKKSO..',
  'OBbBOVVVVVVOO...',
  'OBBBOOVVVVO.....',
  '.OOOBOVVVVO.....',
  '....OOVVVVO.....',
  '...OPPOO.OPPO...',
  '..OPPO....OPPO..',
  '..OZZO....OZZO..',
  '..OOO......OOO..',
];

const FRAME_RUN_2: string[] = [
  '................',
  '.....OOOOOO.....',
  '....OTTTTTTO....',
  '...OTTRRRRRO....',
  '...OGGGGGGGGO...',
  '...OOOOOOOOOO...',
  '...OHHSSSSSSSO..',
  '...OHSSESESSSO..',
  '...OOHSHHHHSSO..',
  '....OSSSSsSSO...',
  '.OOO.OOOOOOO....',
  'OLBLOVVVVKKVO...',
  'OBFBOOVrVVKKO...',
  'OBbBOVVVVVSSO...',
  'OBBBOOVVVVOO....',
  '.OOOBOVVVVO.....',
  '....OOVVVVO.....',
  '....OPPPPPO.....',
  '....OPPOZZO.....',
  '....OZZOOO......',
];

const FRAME_RUN_3: string[] = [
  '.....OOOOOO.....',
  '....OTTTTTTO....',
  '...OTTRRRRRO....',
  '...OGGGGGGGGO...',
  '...OOOOOOOOOO...',
  '...OHHSSSSSSSO..',
  '...OHSSESESSSO..',
  '...OOHSHHHHSSO..',
  '....OSSSSsSSO...',
  '.OOO.OOOOOOO....',
  'OLBLOVVVVKKVO...',
  'OBFBOKKVVVVVO...',
  'OBbBOKKSSVVOO...',
  'OBBBOOVVVVO.....',
  '.OOOBOVVVVO.....',
  '....OOVVVVO.....',
  '....OPPOOPPO....',
  '...OPPO..OPPO...',
  '...OZZO...OZZO..',
  '...OOO.....OOO..',
];

const FRAME_JUMP: string[] = [
  '.....OOOOOO.....',
  '....OTTTTTTO....',
  '...OTTRRRRRO....',
  '...OGGGGGGGGO...',
  '...OOOOOOOOOO...',
  '...OHHSSSSSSSO..',
  '...OHSSESESSSO..',
  '...OOHSHHHHSSO..',
  '....OSSSSsSSO...',
  '.OOO.OOOOOOO.OO.',
  'OLBLOVVVVKKVOSSO',
  'OBFBOOVrVVKKOOK.',
  'OBbBOVVVVVVOO...',
  'OBBBOOVVVVO.....',
  '.OOOBOVVVVO.....',
  '....OOVVVVO.....',
  '...OPPP..OPPO...',
  '...OZZO...OZZO..',
  '...OOO.....OOO..',
  '................',
];

const FRAME_FALL: string[] = [
  '....OOOOOO......',
  '...OTTTTTTO.....',
  '..OTTRRRRRO.....',
  '..OGGGGGGGGO....',
  '..OOOOOOOOOO....',
  '...OHHSSSSSSSO..',
  '...OHSSESESSSO..',
  '...OOHSHHHHSSO..',
  '....OSSSSsSSO...',
  '.OOO.OOOOOOO....',
  'OLBLOVVVVKKVO...',
  'OBFBOOVrVVKKSSO.',
  'OBbBOVVVVVVOO...',
  'OBBBOOVVVVO.....',
  '.OOOBOVVVVO.....',
  '....OOVVVVO.....',
  '....OPPOOPPO....',
  '....OZZOOZZO....',
  '....OOO..OOO....',
  '................',
];

const FRAME_HURT: string[] = [
  '....OOOOOO......',
  '...OTTTTTTO.....',
  '..OTTRRRRRO.....',
  '..OGGGGGGGGO....',
  '..OOOOOOOOOO....',
  '..OHHSSSSSSSO...',
  '..OHSSRSERSSO...',
  '..OOHSHHHHSSO...',
  '...OSSSSsSSO....',
  'OOO.OOOOOOO.....',
  'LBLOVVVVKKVO....',
  'BFBOOVrVVKKSO...',
  'BbBOVVVVVVOO....',
  'BBBOOVVVVO......',
  'OOOBOVVVVO......',
  '...OOVVVVO......',
  '..OPPO..OPPO....',
  '..OZZO..OZZO....',
  '..OOO....OOO....',
  '................',
];

const FRAME_SKI_STRAIGHT: string[] = [
  '.....OOOOOO.....',
  '....OTTTTTTO....',
  '...OTTRRRRRO....',
  '...OGGGGGGGGO...',
  '...OOOOOOOOOO...',
  '...OHHSSSSSSSO..',
  '...OHSSESESSSO..',
  '...OOHSHHHHSSO..',
  '....OSSSSsSSO...',
  '..RRRROOOOOOO...',
  '.RRLBLOVVVVKKO..',
  'R.OBFBOOVrVVKKO.',
  '..OBbBOVVVVVSSO.',
  '..OBBBOOVVVVOO..',
  '...OOOBOVVVVO...',
  '.....OOVVVVO....',
  '....OPPOOPPO....',
  '....OZZOOZZO....',
  '..BBBBBBBBBBBB..',
  '.bbbbbbbbbbbb...',
];

const FRAME_SKI_LEFT: string[] = [
  '....OOOOOO......',
  '...OTTTTTTO.....',
  '..OTTRRRRRO.....',
  '..OGGGGGGGGO....',
  '..OOOOOOOOOO....',
  '..OHHSSSSSSSO...',
  '..OHSSESESSSO...',
  '..OOHSHHHHSSO...',
  '...OSSSSsSSO....',
  '...OOOOOOORRRR..',
  '..OLBLOVVKKO.RR.',
  '..OBFBOOVrVKO...',
  '..OBbBOVVVSSO...',
  '..OBBBOOVVOO....',
  '...OOOBOVVO.....',
  '....OOVVVVO.....',
  '...OPPOOPPO.....',
  '..OZZOOZZO......',
  'BBBBBBBBBBBB....',
  'bbbbbbbbbbbb....',
];

const FRAME_SKI_RIGHT: string[] = [
  '......OOOOOO....',
  '.....OTTTTTTO...',
  '.....OTTRRRRRO..',
  '....OGGGGGGGGO..',
  '....OOOOOOOOOO..',
  '...OHHSSSSSSSO..',
  '...OHSSESESSSO..',
  '...OOHSHHHHSSO..',
  '....OSSSSsSSO...',
  '.RRRR.OOOOOOO...',
  'RR.OLBLOVVVKKO..',
  '...OBFBOOVrVVKO.',
  '...OBbBOVVVVSSO.',
  '...OBBBOOVVVOO..',
  '....OOOBOVVVO...',
  '.....OOVVVVO....',
  '.....OPPOOPPO...',
  '......OZZOOZZO..',
  '....BBBBBBBBBBBB',
  '....bbbbbbbbbbbb',
];

const FRAME_CLIMB_UP: string[] = [
  '.....OOOOOO.....',
  '....OTTTTTTO....',
  '...OTTRRRRRO....',
  '...OGGGGGGGGO...',
  '...OOOOOOOOOO...',
  '...OHHSSSSSSSO..',
  '...OHSSESESSSO..',
  '...OOHSHHHHSSO..',
  '....OSSSSsSSO...',
  '.OOO.OOOOOOO.OO.',
  'OLBLOVVVVKKVOSSO',
  'OBFBOOVrVVKKOOK.',
  'OBbBOVVVVVVOO...',
  'OBBBOOVVVVO.RR..',
  '.OOOBOVVVVO..RG.',
  '....OOVVVVO..R..',
  '...OPPP..OPPO...',
  '...OZZO...OZZO..',
  '...OOO.....OOO..',
  '................',
];

const FRAME_CLIMB_FALL: string[] = [
  '....OOOOOO...R..',
  '...OTTTTTTO..RG.',
  '..OTTRRRRRO.RR..',
  '..OGGGGGGGGO....',
  '..OOOOOOOOOO....',
  '...OHHSSSSSSSO..',
  '...OHSSESESSSO..',
  '...OOHSHHHHSSO..',
  '....OSSSSsSSO...',
  '.OOO.OOOOOOO....',
  'OLBLOVVVVKKVO...',
  'OBFBOOVrVVKKSSO.',
  'OBbBOVVVVVVOO...',
  'OBBBOOVVVVO.....',
  '.OOOBOVVVVO.....',
  '....OOVVVVO.....',
  '....OPPOOPPO....',
  '....OZZOOZZO....',
  '....OOO..OOO....',
  '................',
];

const FRAME_SPRINT_1: string[] = [
  '......OOOOOO....',
  '.....OTTTTTTO...',
  '....OTTRRRRRO...',
  '....OGGGGGGGGO..',
  '....OOOOOOOOOO..',
  '....OHHSSSSSSSO.',
  '....OHSSESESSSO.',
  '....OOHSHHHHSSO.',
  '.....OSSSSsSSO..',
  '.RRR..OOOOOOO...',
  'OLBLOVVVVKKKVO..',
  'OBFBOOVrVVKKSO..',
  'OBbBOVVVVVVOO...',
  'OBBBOOVVVVO.....',
  '.OOOBOVVVVO.....',
  '....OOVVVVO.....',
  '..OPPOO..OPPO...',
  '.OPPO.....OPPO..',
  '.OZZO.....OZZO..',
  '.OOO.......OOO..',
];

const FRAME_SPRINT_2: string[] = [
  '................',
  '......OOOOOO....',
  '.....OTTTTTTO...',
  '....OTTRRRRRO...',
  '....OGGGGGGGGO..',
  '....OOOOOOOOOO..',
  '....OHHSSSSSSSO.',
  '....OHSSESESSSO.',
  '....OOHSHHHHSSO.',
  '.....OSSSSsSSO..',
  'RRRR..OOOOOOO...',
  'OLBLOVVVVKKVO...',
  'OBFBOOKKVVVVO...',
  'OBbBOOKKSSVVO...',
  'OBBBOOVVVVOO....',
  '.OOOBOVVVVO.....',
  '....OOVVVVO.....',
  '....OPPOOPPO....',
  '....OPPOZZO.....',
  '....OZZOOO......',
];

const FRAME_STUMBLE: string[] = [
  '................',
  '...OOOOOO.......',
  '..OTTTTTTO......',
  '.OTTRRRRRO......',
  '.OGGGGGGGGO.....',
  '.OOOOOOOOOO.....',
  '.OHHSSSSSSSO....',
  '.OHSSESESSSO....',
  '.OOHSHHHHSSO....',
  '..OSSSSsSSO.....',
  '.OOO.OOOOOOO....',
  'OLBLOVVVVKKVO...',
  'OBFBOOVrVVKKSSO.',
  'OBbBOVVVVVVOO...',
  'OBBBOOVVVVO.....',
  '.OOOBOVVVVO.....',
  '...OPPOO.OPPO...',
  '..OPPO....OZZO..',
  '..OZZO....OOO...',
  '..OOO...........',
];

const DADI_PALETTE: Record<string, string> = {
  ...PALETTE,
  T: '#1E6B47', // Forest-green Pahadi headscarf
  G: '#2E8B57',
  R: '#F4B41A',
  V: '#9E2A2B', // Crimson-maroon woolen sadri
  r: '#D97706',
  P: '#5C3A28', // Warm woolen ghagra skirt tone
};

export interface DrawDidaOptions {
  x: number;
  y: number;
  pixelSize?: number;
  state: DidaAnimState;
  timeMs: number;
  flipX?: boolean;
  flashWhite?: boolean;
  hasExtraKafalGlow?: boolean;
  character?: 'dida' | 'dadi';
}

function selectFrame(state: DidaAnimState, timeMs: number): string[] {
  switch (state) {
    case 'idle':
      return Math.floor(timeMs / 420) % 2 === 0 ? FRAME_IDLE_A : FRAME_IDLE_B;
    case 'run': {
      const idx = Math.floor(timeMs / 95) % 4;
      if (idx === 0) return FRAME_RUN_1;
      if (idx === 1 || idx === 3) return FRAME_RUN_2;
      return FRAME_RUN_3;
    }
    case 'jump':
      return FRAME_JUMP;
    case 'fall':
      return FRAME_FALL;
    case 'hurt':
      return FRAME_HURT;
    case 'ski':
      return FRAME_SKI_STRAIGHT;
    case 'ski-left':
      return FRAME_SKI_LEFT;
    case 'ski-right':
      return FRAME_SKI_RIGHT;
    case 'climb-up':
      return FRAME_CLIMB_UP;
    case 'climb-fall':
      return FRAME_CLIMB_FALL;
    case 'sprint':
      return Math.floor(timeMs / 75) % 2 === 0 ? FRAME_SPRINT_1 : FRAME_SPRINT_2;
    case 'stumble':
      return FRAME_STUMBLE;
  }
}

/**
 * Renders the pixel-art Garhwali Dida mascot onto any 2D canvas.
 * Coordinate (x, y) is the top-left corner of the sprite bounding box.
 */
export function drawDida(ctx: CanvasRenderingContext2D, options: DrawDidaOptions): void {
  const {
    x,
    y,
    pixelSize = 2,
    state,
    timeMs,
    flipX = false,
    flashWhite = false,
    character = 'dida',
  } = options;

  const activePalette = character === 'dadi' ? DADI_PALETTE : PALETTE;
  const frame = selectFrame(state, timeMs);
  const startX = Math.round(x);
  const startY = Math.round(y);

  for (let row = 0; row < frame.length; row++) {
    const line = frame[row];
    for (let col = 0; col < line.length; col++) {
      const ch = line[col];
      if (ch === '.') continue;
      const color = flashWhite ? '#FFF6E5' : activePalette[ch];
      if (!color) continue;

      const drawCol = flipX ? DIDA_GRID_WIDTH - 1 - col : col;
      ctx.fillStyle = color;
      ctx.fillRect(
        startX + drawCol * pixelSize,
        startY + row * pixelSize,
        pixelSize,
        pixelSize,
      );
    }
  }
}
