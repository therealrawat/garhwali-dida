export const LOGICAL_WIDTH = 384;
export const LOGICAL_HEIGHT = 240;
export const GROUND_OFFSET_FROM_BOTTOM = 44;

// Dida sprite & hitbox
export const DIDA_PIXEL_SIZE = 2;
export const DIDA_WIDTH = 32;
export const DIDA_HEIGHT = 40;
export const DIDA_X = 114;

export const DIDA_HITBOX = {
  offsetX: 8,
  offsetY: 7,
  width: 16,
  height: 31,
};

// Physics
export const GRAVITY = 1480;
export const FAST_FALL_MULT = 2.35;
export const JUMP_VELOCITY = -495;
export const SPRING_VAULT_VELOCITY = -575;
export const JUMP_CUT_MULT = 0.52;
export const MAX_FALL_SPEED = 640;
export const COYOTE_TIME_SEC = 0.11;
export const JUMP_BUFFER_SEC = 0.12;

// Speed & Chase curve
export const BASE_SPEED = 165;
export const MAX_SPEED = 340;
export const SPEED_ACCEL_PER_SEC = 2.8;

export const CHAI_SPEED_MULT = 1.38;
export const CHAI_DURATION_SEC = 3.4;

export const STUMBLE_DURATION_SEC = 0.55;
export const STUMBLE_SPEED_MULT = 0.68;

export const CHASE_GAP_START = 96;
export const CHASE_GAP_MAX = 152;
export const CHASE_GAP_MIN = 0;

export const TAKEDOWN_DURATION_SEC = 1.2;

// Biomes & Rotations
export const TERRAIN_SEGMENT_METERS = 260;
export const PREDATOR_SEGMENT_METERS = 330;

// Scoring
export const METERS_PER_PIXEL = 0.055;
export const KAFAL_SCORE = 25;
export const CHAI_SCORE = 50;
export const VAULT_SCORE = 40;
export const MILESTONE_METERS = 250;
