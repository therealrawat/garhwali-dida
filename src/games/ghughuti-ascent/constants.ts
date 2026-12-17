export const LOGICAL_WIDTH = 384;
export const LOGICAL_HEIGHT = 240;

export const DIDA_PIXEL_SIZE = 2;
export const DIDA_WIDTH = 32;
export const DIDA_HEIGHT = 40;

export const DIDA_HITBOX = {
  offsetX: 8,
  offsetY: 6,
  width: 16,
  height: 32,
};

// Vertical climber physics
export const GRAVITY = 960;
export const MAX_FALL_SPEED = 560;
export const BOUNCE_VELOCITY = -475;
export const SPRING_VELOCITY = -705;
export const STOMP_VELOCITY = -530;
export const GARLAND_ROCKET_VELOCITY = -620;
export const GARLAND_DURATION_SEC = 2.3;

// Steering physics
export const KEYBOARD_STEER_ACCEL = 1120;
export const MAX_STEER_VX = 225;
export const STEER_FRICTION = 9;
export const DRAG_FOLLOW_GAIN = 15;

// Platforms & generation
export const PLATFORM_WIDTH = 56;
export const PLATFORM_HEIGHT = 10;
export const MIN_STEP_GAP = 42;
export const MAX_STEP_GAP = 82;

// Altitude, scoring & milestones
export const METERS_PER_PIXEL = 0.09;
export const KAFAL_SCORE = 25;
export const GARLAND_SCORE = 60;
export const EAGLE_STOMP_SCORE = 80;
export const SPRING_SCORE = 20;
export const EAGLE_START_METERS = 200;
export const MILESTONE_METERS = 250;
