export const LOGICAL_WIDTH = 384;
export const LOGICAL_HEIGHT = 240;

// Top HUD reserved space (HTML overlay renders crisp bar at top)
export const HUD_HEIGHT = 24;

// Rooftop geometry (logical coordinates)
export const ROOF_MIN_X = 138;
export const ROOF_MAX_X = 352;
export const ROOF_Y_BASE = 152;
export const COURTYARD_Y_BASE = 202;

// Dida / Dadi movement & sprite sizing
export const DIDA_HEIGHT = 42;
export const DIDA_WALK_SPEED = 112;

// Invisible signal bubble (logical radius ~38px ≈ ~115-120px on scaled desktop stage)
export const SIGNAL_RADIUS = 38;
export const SIGNAL_CORE_RADIUS = 18;
export const SIGNAL_EDGE_RADIUS = 62; // Faint 1-bar hint zone when arm raised

// Progress & battery tuning
export const DOWNLOAD_RATE_2_BARS = 5.4; // % per sec at 2 bars
export const DOWNLOAD_RATE_3_BARS = 8.4; // % per sec at 3 bars
export const BATTERY_DRAIN_RAISED = 2.65; // % per sec while screen at 100% brightness
export const BATTERY_DRAIN_IDLE = 0.35; // % per sec slow ambient drain
export const BATTERY_FUMBLE_PENALTY = 4.5; // % lost when a crow knocks the phone

// Milestone relocations every 25%
export const MILESTONE_PERCENTS = [25, 50, 75] as const;

// Crow / Kawwa tuning
export const FUMBLE_DURATION_SEC = 0.9;
export const CROW_WARN_SEC = 0.85;
export const CROW_BASE_SPEED = 116;

// Authentic Garhwali popups & atmosphere lines
export const GARHWALI_LOADING_PHRASES = {
  early: 'सिग्नल खोजणु...',
  mid: 'छत का कोणा मा जाओ...',
  late: 'कौवा बटी बचो...',
  ready: 'नेटवर्क मिल गया!',
} as const;

export const POPUP_ONE_BAR = 'एक डंडा आया!';
export const POPUP_GOOD_SIGNAL = 'नेटवर्क मिल गया!';
export const POPUP_SIGNAL_DROPPED = 'नेटवर्क कट गया, थोड़ा आगे बढ़ो!';
export const POPUP_TASK_COMPLETE = 'कंडी बांधा, काम हो गया!';
export const POPUP_BATTERY_DEAD = 'बैटरी खत्म हो गई!';
export const POPUP_CROW_HITS = ['कौवा आ गया!', 'फोन संभळ!'] as const;
export const POPUP_CROW_DODGE = 'शाबाश! बच गया!';
export const POPUP_WIND_SHIFT = 'हवा तेज च!';
