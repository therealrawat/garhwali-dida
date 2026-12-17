export const LOGICAL_WIDTH = 384;
export const LOGICAL_HEIGHT = 240;
export const PORTRAIT_LOGICAL_HEIGHT = 320;

export const DIDA_PIXEL_SIZE = 2;
export const DIDA_WIDTH = 32;
export const DIDA_HEIGHT = 40;
export const DIDA_Y_LANDSCAPE = 48;
export const DIDA_Y_PORTRAIT = 68;

// Forgiving ski/boot hitbox at Dida's snow contact zone
export const DIDA_HITBOX = {
  offsetX: 9,
  offsetY: 22,
  width: 14,
  height: 15,
};

export const SIDE_MARGIN = 14;

// Downhill speed curve (px/sec)
export const BASE_SPEED = 118;
export const MAX_SPEED = 275;
export const SPEED_ACCEL_PER_SEC = 2.4;

// Steering physics
export const KEYBOARD_STEER_ACCEL = 1050;
export const MAX_STEER_VX = 205;
export const STEER_FRICTION = 10;
export const DRAG_FOLLOW_GAIN = 14;

// Power-ups & Ramp Jump
export const CHAI_SPEED_MULT = 1.38;
export const CHAI_DURATION_SEC = 4.5;
export const RAMP_AIR_DURATION_SEC = 0.78;
export const RAMP_PEAK_HEIGHT = 28;

// Scoring & Progression
export const METERS_PER_PIXEL = 0.08;
export const GATE_BONUS_SCORE = 50;
export const KAFAL_SCORE = 25;
export const CHAI_SCORE = 40;
export const RAMP_FLIP_SCORE = 75;
export const MILESTONE_METERS = 250;
export const LEOPARD_START_METERS = 800;
