import type { RunnerCharacter, SaveState } from './types';

const STORAGE_KEY = 'garhwali_dida_save_v1';
const SAVE_VERSION = 1;

const DEFAULT_SAVE: SaveState = {
  version: SAVE_VERSION,
  totalKafals: 0,
  highScores: {},
  bestWaves: {},
  bestDistances: {},
  predatorEncounters: {},
  unlockedGames: ['kafal-runner'],
  muted: false,
  lastPlayedGameId: 'kafal-runner',
  selectedCharacter: 'dida',
};

export function loadSaveState(): SaveState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_SAVE,
        highScores: {},
        bestWaves: {},
        bestDistances: {},
        predatorEncounters: {},
        unlockedGames: [...DEFAULT_SAVE.unlockedGames],
      };
    }
    const parsed = JSON.parse(raw) as Partial<SaveState>;
    return {
      version: SAVE_VERSION,
      totalKafals: typeof parsed.totalKafals === 'number' && parsed.totalKafals >= 0 ? Math.floor(parsed.totalKafals) : 0,
      highScores: parsed.highScores && typeof parsed.highScores === 'object' ? { ...parsed.highScores } : {},
      bestWaves: parsed.bestWaves && typeof parsed.bestWaves === 'object' ? { ...parsed.bestWaves } : {},
      bestDistances: parsed.bestDistances && typeof parsed.bestDistances === 'object' ? { ...parsed.bestDistances } : {},
      predatorEncounters: parsed.predatorEncounters && typeof parsed.predatorEncounters === 'object' ? { ...parsed.predatorEncounters } : {},
      unlockedGames:
        Array.isArray(parsed.unlockedGames) && parsed.unlockedGames.length > 0
          ? Array.from(new Set(['kafal-runner', ...parsed.unlockedGames]))
          : ['kafal-runner'],
      muted: Boolean(parsed.muted),
      lastPlayedGameId: typeof parsed.lastPlayedGameId === 'string' ? parsed.lastPlayedGameId : 'kafal-runner',
      selectedCharacter: parsed.selectedCharacter === 'dadi' ? 'dadi' : 'dida',
    };
  } catch {
    return {
      ...DEFAULT_SAVE,
      highScores: {},
      bestWaves: {},
      bestDistances: {},
      predatorEncounters: {},
      unlockedGames: [...DEFAULT_SAVE.unlockedGames],
    };
  }
}

export function saveSaveState(state: SaveState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota/private-mode storage errors gracefully
  }
}

export function addKafals(amount: number): SaveState {
  const current = loadSaveState();
  const next: SaveState = {
    ...current,
    totalKafals: Math.max(0, current.totalKafals + Math.floor(amount)),
  };
  saveSaveState(next);
  return next;
}

export function updateHighScore(gameId: string, score: number): { state: SaveState; isNewHighScore: boolean } {
  const current = loadSaveState();
  const prevBest = current.highScores[gameId] ?? 0;
  const cleanScore = Math.max(0, Math.floor(score));
  const isNewHighScore = cleanScore > prevBest;
  const next: SaveState = {
    ...current,
    highScores: {
      ...current.highScores,
      [gameId]: Math.max(prevBest, cleanScore),
    },
  };
  saveSaveState(next);
  return { state: next, isNewHighScore };
}

export function updateBestWave(gameId: string, wave: number): number {
  const current = loadSaveState();
  const prevBest = current.bestWaves?.[gameId] ?? 0;
  const cleanWave = Math.max(0, Math.floor(wave));
  const nextBest = Math.max(prevBest, cleanWave);
  const next: SaveState = {
    ...current,
    bestWaves: {
      ...(current.bestWaves ?? {}),
      [gameId]: nextBest,
    },
  };
  saveSaveState(next);
  return nextBest;
}

export function updateBhagDidaStats(
  distanceMeters: number,
  predatorCounts: Record<string, number>,
): { bestDistance: number } {
  const current = loadSaveState();
  const prevDist = current.bestDistances?.['bhag-dida'] ?? 0;
  const bestDistance = Math.max(prevDist, Math.max(0, Math.floor(distanceMeters)));

  const mergedEncounters: Record<string, number> = {
    ...(current.predatorEncounters ?? {}),
  };
  for (const [k, v] of Object.entries(predatorCounts)) {
    mergedEncounters[k] = (mergedEncounters[k] ?? 0) + v;
  }

  const next: SaveState = {
    ...current,
    bestDistances: {
      ...(current.bestDistances ?? {}),
      ['bhag-dida']: bestDistance,
    },
    predatorEncounters: mergedEncounters,
  };
  saveSaveState(next);
  return { bestDistance };
}

export function setMutedPreference(muted: boolean): SaveState {
  const current = loadSaveState();
  const next: SaveState = { ...current, muted };
  saveSaveState(next);
  return next;
}

export function unlockGame(gameId: string): SaveState {
  const current = loadSaveState();
  if (current.unlockedGames.includes(gameId)) return current;
  const next: SaveState = {
    ...current,
    unlockedGames: [...current.unlockedGames, gameId],
  };
  saveSaveState(next);
  return next;
}

export function unlockGameWithKafals(
  gameId: string,
  cost: number,
): { state: SaveState; unlocked: boolean } {
  const current = loadSaveState();
  if (current.unlockedGames.includes(gameId)) {
    return { state: current, unlocked: true };
  }
  if (current.totalKafals < cost) {
    return { state: current, unlocked: false };
  }
  const next: SaveState = {
    ...current,
    totalKafals: current.totalKafals - cost,
    unlockedGames: [...current.unlockedGames, gameId],
  };
  saveSaveState(next);
  return { state: next, unlocked: true };
}

export function setLastPlayedGame(gameId: string): SaveState {
  const current = loadSaveState();
  const next: SaveState = { ...current, lastPlayedGameId: gameId };
  saveSaveState(next);
  return next;
}

export function getSelectedCharacter(): RunnerCharacter {
  return loadSaveState().selectedCharacter === 'dadi' ? 'dadi' : 'dida';
}

export function setSelectedCharacter(character: RunnerCharacter): SaveState {
  const current = loadSaveState();
  const next: SaveState = { ...current, selectedCharacter: character };
  saveSaveState(next);
  return next;
}
