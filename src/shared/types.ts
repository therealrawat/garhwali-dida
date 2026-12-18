export type GameStatus = 'idle' | 'playing' | 'paused' | 'gameover';
export type RunnerCharacter = 'dida' | 'dadi';

export interface GameHudSnapshot {
  score: number;
  kafals: number;
  bestScore: number;
  distance?: number;
  speedMultiplier?: number;
  combo?: number;
  badgeText?: string;
}

export interface GameEndResult {
  score: number;
  kafals: number;
  isNewHighScore: boolean;
  distance?: number;
  summary?: string;
  badgeText?: string;
}

export interface GameCallbacks {
  onHudUpdate: (hud: GameHudSnapshot) => void;
  onGameOver: (result: GameEndResult) => void;
  onKafalCollect?: (amount: number) => void;
}

export interface GameSessionController {
  start: () => void;
  pause: () => void;
  resume: () => void;
  restart: () => void;
  destroy: () => void;
  handleKeyDown?: (event: KeyboardEvent) => void;
  handleKeyUp?: (event: KeyboardEvent) => void;
}

export interface GameModule {
  id: string;
  title: string;
  garhwaliSubtitle: string;
  description: string;
  badge: string;
  status: 'playable' | 'coming-soon';
  unlockKafals?: number;
  accentColor: string;
  controlsHint: string;
  logicalWidth: number;
  logicalHeight: number;
  mount: (
    canvas: HTMLCanvasElement,
    callbacks: GameCallbacks,
    initialBestScore: number,
  ) => GameSessionController;
}

export interface GameCatalogEntry {
  id: string;
  title: string;
  garhwaliSubtitle: string;
  description: string;
  badge: string;
  status: 'playable' | 'coming-soon';
  unlockKafals?: number;
  accentColor: string;
  controlsHint: string;
  logicalWidth: number;
  logicalHeight: number;
  load: () => Promise<GameModule>;
}

export interface SaveState {
  version: number;
  totalKafals: number;
  highScores: Record<string, number>;
  bestWaves?: Record<string, number>;
  bestDistances?: Record<string, number>;
  predatorEncounters?: Record<string, number>;
  unlockedGames: string[];
  muted: boolean;
  lastPlayedGameId: string;
  selectedCharacter?: RunnerCharacter;
}
