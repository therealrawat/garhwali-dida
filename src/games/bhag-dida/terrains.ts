import { sfx } from '../../shared/audio';
import { drawGridSprite, runnerAssets } from '../../shared/runnerAssets';
import { LOGICAL_WIDTH } from './constants';
import type { TerrainType } from './types';

export interface TerrainConfig {
  type: TerrainType;
  label: string;
  speedMult: number;
  jumpMult: number;
  slipperyLanding: boolean;
  particleColor: string;
  accentColor: string;
}

export const TERRAIN_CONFIGS: Record<TerrainType, TerrainConfig> = {
  khet: {
    type: 'khet',
    label: 'KHET TERRACES',
    speedMult: 1.0,
    jumpMult: 1.0,
    slipperyLanding: false,
    particleColor: '#C6A885',
    accentColor: '#72B043',
  },
  snow: {
    type: 'snow',
    label: 'SNOW RIDGE',
    speedMult: 0.94,
    jumpMult: 0.98,
    slipperyLanding: true,
    particleColor: '#F4F8FF',
    accentColor: '#A9C2E3',
  },
  water: {
    type: 'water',
    label: 'GADHERA STREAM',
    speedMult: 0.78,
    jumpMult: 0.87,
    slipperyLanding: false,
    particleColor: '#7CC6FE',
    accentColor: '#3A86B8',
  },
  bush: {
    type: 'bush',
    label: 'HISALU THICKET',
    speedMult: 0.92,
    jumpMult: 0.96,
    slipperyLanding: false,
    particleColor: '#72B043',
    accentColor: '#9E2A2B',
  },
};

export const TERRAIN_SEQUENCE: TerrainType[] = ['khet', 'snow', 'water', 'bush'];

export function playTerrainFootstep(terrain: TerrainType): void {
  switch (terrain) {
    case 'khet':
      sfx.footstepKhet();
      break;
    case 'snow':
      sfx.footstepSnow();
      break;
    case 'water':
      sfx.footstepWater();
      break;
    case 'bush':
      sfx.footstepBush();
      break;
  }
}

export function drawTerrainGround(
  ctx: CanvasRenderingContext2D,
  terrain: TerrainType,
  scrollPx: number,
  groundY: number,
  logicalHeight: number,
  timeMs: number,
): void {
  const tileW = 48;
  const shift = Math.floor(scrollPx) % tileW;
  const groundH = logicalHeight - groundY;

  const biomeImg = runnerAssets.spritesTerrainBiomes;
  if (runnerAssets.terrainBiomesLoaded && biomeImg) {
    const deepColors: Record<TerrainType, string> = {
      snow: '#526B87',
      water: '#1D496B',
      khet: '#432B1B',
      bush: '#352217',
    };
    ctx.fillStyle = deepColors[terrain];
    ctx.fillRect(0, groundY + 24, LOGICAL_WIDTH, Math.max(0, groundH - 24));

    const drawTileW = 54;
    const drawTileH = 48;
    const tileIdx = Math.floor(scrollPx / drawTileW);
    const tileShift = Math.floor(scrollPx) % drawTileW;
    let idx = tileIdx;

    for (let x = -tileShift; x < LOGICAL_WIDTH + drawTileW; x += drawTileW) {
      let row = 2;
      let col = 0;

      if (terrain === 'snow') {
        row = 0;
        col = idx % 6 === 4 ? 3 : idx % 2 === 0 ? 0 : 1;
      } else if (terrain === 'water') {
        row = 1;
        col = idx % 6 === 4 ? 3 : idx % 5 === 2 ? 2 : 0;
      } else {
        row = 2;
        col = idx % 5 === 3 ? 3 : idx % 2 === 0 ? 0 : 1;
      }

      drawGridSprite(
        ctx,
        biomeImg,
        3,
        4,
        row,
        col,
        x,
        groundY - 6,
        drawTileW + 1,
        drawTileH,
      );
      idx++;
    }
    return;
  }

  switch (terrain) {
    case 'khet': {
      ctx.fillStyle = '#4C8C4A';
      ctx.fillRect(0, groundY, LOGICAL_WIDTH, 5);
      ctx.fillStyle = '#72B043';
      ctx.fillRect(0, groundY, LOGICAL_WIDTH, 2);
      ctx.fillStyle = '#7A5438';
      ctx.fillRect(0, groundY + 5, LOGICAL_WIDTH, groundH - 5);
      ctx.fillStyle = '#5B3D28';
      ctx.fillRect(0, groundY + 22, LOGICAL_WIDTH, groundH - 22);

      for (let start = -shift; start < LOGICAL_WIDTH + tileW; start += tileW) {
        ctx.fillStyle = '#9C7352';
        ctx.fillRect(start + 6, groundY + 9, 8, 4);
        ctx.fillRect(start + 26, groundY + 14, 10, 4);
        ctx.fillStyle = '#72B043';
        ctx.fillRect(start + 18, groundY - 2, 2, 2);
        ctx.fillRect(start + 40, groundY - 2, 2, 2);
      }
      break;
    }

    case 'snow': {
      ctx.fillStyle = '#F4F8FF';
      ctx.fillRect(0, groundY, LOGICAL_WIDTH, 9);
      ctx.fillStyle = '#CFE0F5';
      ctx.fillRect(0, groundY + 9, LOGICAL_WIDTH, groundH - 9);
      ctx.fillStyle = '#8FAACC';
      ctx.fillRect(0, groundY + 24, LOGICAL_WIDTH, groundH - 24);

      for (let start = -shift; start < LOGICAL_WIDTH + tileW; start += tileW) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(start + 4, groundY - 1, 10, 2);
        ctx.fillRect(start + 26, groundY + 2, 12, 3);
        ctx.fillStyle = '#A9C2E3';
        ctx.fillRect(start + 14, groundY + 13, 10, 3);
      }
      break;
    }

    case 'water': {
      const ripple = Math.floor(timeMs / 180) % 2;
      ctx.fillStyle = '#3A86B8';
      ctx.fillRect(0, groundY, LOGICAL_WIDTH, 14);
      ctx.fillStyle = '#2A6894';
      ctx.fillRect(0, groundY + 14, LOGICAL_WIDTH, groundH - 14);
      ctx.fillStyle = '#1D496B';
      ctx.fillRect(0, groundY + 28, LOGICAL_WIDTH, groundH - 28);

      for (let start = -shift; start < LOGICAL_WIDTH + tileW; start += tileW) {
        ctx.fillStyle = '#7CC6FE';
        ctx.fillRect(start + 4 + ripple * 2, groundY + 1, 14, 2);
        ctx.fillRect(start + 28 - ripple * 2, groundY + 5, 10, 2);
        ctx.fillStyle = '#BFE7FF';
        ctx.fillRect(start + 10, groundY + 10, 6, 2);
      }
      break;
    }

    case 'bush': {
      ctx.fillStyle = '#2D5E40';
      ctx.fillRect(0, groundY, LOGICAL_WIDTH, 7);
      ctx.fillStyle = '#1C3B2B';
      ctx.fillRect(0, groundY + 7, LOGICAL_WIDTH, groundH - 7);
      ctx.fillStyle = '#3A2820';
      ctx.fillRect(0, groundY + 22, LOGICAL_WIDTH, groundH - 22);

      for (let start = -shift; start < LOGICAL_WIDTH + tileW; start += tileW) {
        ctx.fillStyle = '#4C8C4A';
        ctx.fillRect(start + 4, groundY - 2, 10, 3);
        ctx.fillRect(start + 26, groundY - 3, 8, 4);
        ctx.fillStyle = '#E0243C';
        ctx.fillRect(start + 8, groundY + 2, 2, 2);
        ctx.fillRect(start + 30, groundY + 1, 2, 2);
      }
      break;
    }
  }
}
