export const LOGICAL_WIDTH = 384;
export const LOGICAL_HEIGHT = 240;
export const PORTRAIT_LOGICAL_HEIGHT = 320;
export const GROUND_OFFSET_FROM_BOTTOM = 44;

export const GROUND_Y = LOGICAL_HEIGHT - GROUND_OFFSET_FROM_BOTTOM;

// Dida sprite logical size (16x20 grid * pixelSize 2)
export const DIDA_PIXEL_SIZE = 2;
export const DIDA_WIDTH = 32;
export const DIDA_HEIGHT = 40;
export const DIDA_X = 52;

// Forgiving hitbox inset relative to sprite bounding box
export const DIDA_HITBOX = {
  offsetX: 8,
  offsetY: 7,
  width: 16,
  height: 31,
};

// Physics
export const GRAVITY = 1480;
export const FAST_FALL_MULT = 2.35;
export const JUMP_VELOCITY = -490;
export const JUMP_CUT_MULT = 0.52;
export const MAX_FALL_SPEED = 640;
export const COYOTE_TIME_SEC = 0.11;
export const JUMP_BUFFER_SEC = 0.12;

// Speed curve (px/sec)
export const BASE_SPEED = 160;
export const MAX_SPEED = 365;
export const SPEED_ACCEL_PER_SEC = 3.1;

// Scoring
export const METERS_PER_PIXEL = 0.055;
export const KAFAL_SCORE = 25;
export const GOLDEN_KAFAL_SCORE = 100;
export const MILESTONE_METERS = 250;
