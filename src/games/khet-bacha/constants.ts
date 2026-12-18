export const LOGICAL_WIDTH = 360;
export const LOGICAL_HEIGHT = 676;

export const HUD_HEIGHT = 40;
export const BOTTOM_BAR_HEIGHT = 48;
export const TERRACE_COUNT = 4;
export const PATCHES_PER_ROW = 8;
export const MAX_CROP_HEARTS = 5;

// 8 crop positions centered cleanly within bg.png's painted brown soil beds
export const CROP_PATCH_XS = [44, 83, 122, 161, 199, 238, 277, 316] as const;

// Background natural dimensions & exact vertical landmarks in bg.png (1512x2688)
export const BG_NATURAL_WIDTH = 1512;
export const BG_NATURAL_HEIGHT = 2688;
const BG_BOTTOM_CROP_Y = 2636;
const BG_PATH_FEET_Y = 846;
const BG_WALL_BOTTOM_Y = 1115;
const BG_ROW_TOP_YS = [1150, 1550, 1958, 2380] as const;
const BG_ROW_SOIL_BOT_YS = [1425, 1816, 2226, 2636] as const;
const BG_ROW_GROUND_YS = [1396, 1790, 2200, 2602] as const;
const BG_ROW_LIP_BOT_YS = [1550, 1958, 2380, 2636] as const;

// Dida wall patrol & aiming
export const DIDA_WALL_MARGIN = 26;
export const DIDA_MOVE_SPEED = 240;
export const PEBBLE_SPEED = 540;
export const THROW_COOLDOWN_SEC = 0.15;
export const TAP_TARGET_RADIUS = 40;

// Chappal Rage & Super Move
export const RAGE_MAX = 100;
export const RAGE_ON_HIT = 7;
export const RAGE_ON_SHOO = 14;
export const RAGE_ON_BOAR_SHOO = 18;
export const CHAPPAL_SPEED = 560;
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
  bgDrawTop: number;
  bgDrawHeight: number;
  bgSrcY: number;
  bgSrcH: number;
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
  const safeH = Math.max(560, Math.round(logicalHeight));
  const bottomBarY = safeH - BOTTOM_BAR_HEIGHT;
  const playHeight = bottomBarY - HUD_HEIGHT;

  // Preserve exact 1:1 aspect ratio of bg.png by revealing extra top sky on taller viewports
  const scale = LOGICAL_WIDTH / BG_NATURAL_WIDTH;
  const neededSrcH = playHeight / scale;
  const maxSrcH = BG_BOTTOM_CROP_Y;

  let bgSrcY: number;
  let bgSrcH: number;
  let bgDrawTop: number;
  let bgDrawHeight: number;

  if (neededSrcH <= maxSrcH) {
    bgSrcH = neededSrcH;
    bgSrcY = Math.max(0, BG_BOTTOM_CROP_Y - bgSrcH);
    bgDrawTop = HUD_HEIGHT;
    bgDrawHeight = playHeight;
  } else {
    bgSrcY = 0;
    bgSrcH = maxSrcH;
    bgDrawHeight = Math.round(maxSrcH * scale);
    bgDrawTop = bottomBarY - bgDrawHeight;
  }

  const mapBgY = (bgY: number): number =>
    Math.round(bgDrawTop + (bgY - bgSrcY) * scale);

  const wallTopY = mapBgY(BG_PATH_FEET_Y);
  const terracesTopY = mapBgY(BG_WALL_BOTTOM_Y);
  const wallHeight = Math.max(24, terracesTopY - wallTopY);
  const skyHeight = Math.max(60, wallTopY - HUD_HEIGHT);

  const rows: TerraceRowLayout[] = [];
  for (let i = 0; i < TERRACE_COUNT; i++) {
    const top = mapBgY(BG_ROW_TOP_YS[i]);
    const soilBottom = mapBgY(BG_ROW_SOIL_BOT_YS[i]);
    const groundY = mapBgY(BG_ROW_GROUND_YS[i]);
    const bottom = mapBgY(BG_ROW_LIP_BOT_YS[i]);
    rows.push({
      index: i,
      top,
      bottom,
      height: Math.max(32, bottom - top),
      soilBottom,
      groundY,
      wallRimHeight: Math.max(8, bottom - soilBottom),
    });
  }

  const btnW = 184;
  const btnH = 32;
  const chappalButton: ButtonRect = {
    x: Math.round((LOGICAL_WIDTH - btnW) / 2),
    y: bottomBarY + 8,
    w: btnW,
    h: btnH,
  };

  return {
    logicalHeight: safeH,
    hudHeight: HUD_HEIGHT,
    skyTop: HUD_HEIGHT,
    skyHeight,
    bgDrawTop,
    bgDrawHeight,
    bgSrcY,
    bgSrcH,
    wallTopY,
    wallHeight,
    terracesTopY,
    terracesBottomY: bottomBarY,
    bottomBarY,
    bottomBarHeight: BOTTOM_BAR_HEIGHT,
    didaPixelSize: 2,
    spriteScale: 2,
    rows,
    chappalButton,
  };
}
