import {
  BRICK_GAP,
  BRICK_HEIGHT,
  BRICK_WIDTH,
  GRID_LEFT,
  GRID_TOP,
} from './constants';
import type { BrickEntity, BrickKind } from './types';

export interface AipanPatternDef {
  name: string;
  rows: string[];
}

/**
 * Handcrafted 11-column symmetric Aipan brick patterns.
 * Legend:
 *  '.' = empty
 *  'G' = Gerua Tile (1 hit)
 *  'B' = Biswar Star Tile (2 hits)
 *  'H' = Brass Ghanti Block (1 hit + drop)
 *  'P' = Pathal Stone (unbreakable)
 */
export const AIPAN_PATTERNS: AipanPatternDef[] = [
  {
    name: 'CHOWKI DIAMOND',
    rows: [
      '.....B.....',
      '....BGB....',
      '...BGGGB...',
      '..BGGHGGB..',
      '...BGGGB...',
      '....BGB....',
      '.....B.....',
    ],
  },
  {
    name: 'KAMAL LOTUS',
    rows: [
      'B..G...G..B',
      '.BGGB.BGGB.',
      'GGGHBBBHGGG',
      '.GGBGGGBGG.',
      '..BGGGGGB..',
      'P...BGB...P',
      '....G.G....',
    ],
  },
  {
    name: 'HIMALAYAN PEAKS',
    rows: [
      '..B.....B..',
      '.BGB...BGB.',
      'BGGGB.BGGGB',
      'GGHGGGGGHGG',
      'P.GGGGGGG.P',
      '..B.BGB.B..',
      '....P.P....',
    ],
  },
  {
    name: 'DANDI LATTICE',
    rows: [
      'B.G.B.B.G.B',
      '.G.H.G.H.G.',
      'G.B.G.G.B.G',
      '.P.G.H.G.P.',
      'G.B.G.G.B.G',
      '.G.B.G.B.G.',
      'B.G.....G.B',
    ],
  },
  {
    name: 'GHANTI MANDALA',
    rows: [
      '....BBB....',
      '...BGGGB...',
      '..BGHGHGB..',
      '..BGGGGGB..',
      '.BGGGHGGGB.',
      'PP.BBBBB.PP',
      '....G.G....',
    ],
  },
  {
    name: 'VASUDHARA GARLAND',
    rows: [
      'B.G.H.H.G.B',
      'G.B.G.G.B.G',
      'B.G.B.B.G.B',
      '.P.GGHGG.P.',
      '..BGGGGGB..',
      '.G.B...B.G.',
      'B....H....B',
    ],
  },
];

function charToKind(ch: string): BrickKind | null {
  switch (ch) {
    case 'G':
      return 'gerua';
    case 'B':
      return 'biswar';
    case 'H':
      return 'ghanti';
    case 'P':
      return 'pathal';
    default:
      return null;
  }
}

export function buildWaveBricks(waveNumber: number): {
  patternName: string;
  bricks: BrickEntity[];
} {
  const def = AIPAN_PATTERNS[(waveNumber - 1) % AIPAN_PATTERNS.length];
  const bricks: BrickEntity[] = [];
  let nextId = 1;

  for (let r = 0; r < def.rows.length; r++) {
    const line = def.rows[r];
    for (let c = 0; c < line.length; c++) {
      const kind = charToKind(line[c]);
      if (!kind) continue;
      const hp = kind === 'biswar' ? 2 : kind === 'pathal' ? 999 : 1;
      bricks.push({
        id: nextId++,
        kind,
        x: GRID_LEFT + c * (BRICK_WIDTH + BRICK_GAP),
        y: GRID_TOP + r * (BRICK_HEIGHT + BRICK_GAP),
        width: BRICK_WIDTH,
        height: BRICK_HEIGHT,
        hp,
        maxHp: hp,
        hitFlashTimer: 0,
      });
    }
  }

  return {
    patternName: def.name,
    bricks,
  };
}
