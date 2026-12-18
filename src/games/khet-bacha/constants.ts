export const LOGICAL_WIDTH = 320;
export const LOGICAL_HEIGHT = 480;

export const HUD_HEIGHT = 40;
export const TERRACE_COUNT = 4;
export const PATCHES_PER_ROW = 10;
export const MAX_CROP_HEARTS = 5;

// 10 tightly packed crop positions across 320px width (leaving 0..18 and 302..320 entry edges)
export const CROP_PATCH_XS = [
  28, 57, 86, 115, 144, 176, 205, 234, 263, 292,
] as const;

// Dida wall patrol & aiming
export const DIDA_WALL_MARGIN = 24;
export const DIDA_MOVE_SPEED = 230;
export const PEBBLE_SPEED = 510;
export const THROW_COOLDOWN_SEC = 0.15;
export const TAP_TARGET_RADIUS = 38;

// Chappal Rage & Super Move
export const RAGE_MAX = 100;
export const RAGE_ON_HIT = 7;
export const RAGE_ON_SHOO = 14;
export const RAGE_ON_BOAR_SHOO = 18;
export const CHAPPAL_SPEED = 520;
export const CHAPPAL_HITSTOP_SEC = 0.055;

// Scoring & Kafal rewards
export const SCORE_HIT = 15;
export const SCORE_SHOO_COW = 60;
export const SCORE_SHOO_MONKEY = 80;
export const SCORE_SHOO_BOAR = 100;
export const SCORE_CHAPPAL_BONUS = 40;
export const SCORE_WAVE_CLEAR_BASE = 120;

export interface TerraceRowLayout {
  index: number;
  top: number;
  bottom: number;
  height: number;
  soilBottom: number;
  groundY: number;
  wallRimHeight: number;
}

export interface ButtonRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SceneLayout {
  logicalHeight: number;
  hudHeight: number;
  skyTop: number;
  skyHeight: number;
  wallTopY: number;
  wallHeight: number;
  terracesTopY: number;
  terracesBottomY: number;
  bottomBarY: number;
  bottomBarHeight: number;
  didaPixelSize: 2;
  spriteScale: 2;
  rows: TerraceRowLayout[];
  chappalButton: ButtonRect;
}

export function getSceneLayout(logicalHeight: number): SceneLayout {
  const safeH = Math.max(400, Math.round(logicalHeight));
  const bottomBarHeight = 48;
  const available = safeH - HUD_HEIGHT - bottomBarHeight;
  const skyHeight = Math.max(72, Math.min(132, Math.round(available * 0.22)));
  const wallTopY = HUD_HEIGHT + skyHeight;
  const wallHeight = 28;
  const terracesTopY = wallTopY + wallHeight;
  const terracesBottomY = safeH - bottomBarHeight;
  const terracesTotalH = Math.max(220, terracesBottomY - terracesTopY);
  const wallRimHeight = 14;

  const rows: TerraceRowLayout[] = [];
  for (let i = 0; i < TERRACE_COUNT; i++) {
    const top = Math.round(terracesTopY + (terracesTotalH * i) / TERRACE_COUNT);
    const bottom = Math.round(terracesTopY + (terracesTotalH * (i + 1)) / TERRACE_COUNT);
    const height = bottom - top;
    const soilBottom = bottom - wallRimHeight;
    const groundY = Math.round(top + (soilBottom - top) * 0.78);
    rows.push({
      index: i,
      top,
      bottom,
      height,
      soilBottom,
      groundY,
      wallRimHeight,
    });
  }

  const btnW = 186;
  const btnH = 32;
  const chappalButton: ButtonRect = {
    x: Math.round((LOGICAL_WIDTH - btnW) / 2),
    y: safeH - bottomBarHeight + Math.round((bottomBarHeight - btnH) / 2),
    w: btnW,
    h: btnH,
  };

  return {
    logicalHeight: safeH,
    hudHeight: HUD_HEIGHT,
    skyTop: HUD_HEIGHT,
    skyHeight,
    wallTopY,
    wallHeight,
    terracesTopY,
    terracesBottomY,
    bottomBarY: safeH - bottomBarHeight,
    bottomBarHeight,
    didaPixelSize: 2,
    spriteScale: 2,
    rows,
    chappalButton,
  };
}
