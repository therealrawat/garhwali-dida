import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GAME_REGISTRY } from './games/registry';
import { sfx } from './shared/audio';
import { runnerAssetsReady } from './shared/runnerAssets';
import {
  addKafals,
  loadSaveState,
  setLastPlayedGame,
  setSelectedCharacter,
  unlockGameWithKafals,
  updateHighScore,
} from './shared/storage';
import type {
  GameCatalogEntry,
  GameEndResult,
  GameHudSnapshot,
  GameModule,
  GameSessionController,
  GameStatus,
  RunnerCharacter,
  SaveState,
} from './shared/types';
import { DidaLoader } from './shared/ui/DidaLoader';
import { EndOverlay } from './shared/ui/EndOverlay';
import { GameShell } from './shared/ui/GameShell';
import { HubOverlay } from './shared/ui/HubOverlay';

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

const INITIAL_HUD: GameHudSnapshot = {
  score: 0,
  kafals: 0,
  bestScore: 0,
  distance: 0,
  speedMultiplier: 1,
};

export const App: React.FC = () => {
  const [saveState, setSaveState] = useState<SaveState>(() => loadSaveState());
  const [screen, setScreen] = useState<'hub' | 'game'>('hub');
  const [activeGame, setActiveGame] = useState<GameModule | null>(null);
  const [gameStatus, setGameStatus] = useState<GameStatus>('idle');
  const [hud, setHud] = useState<GameHudSnapshot>(INITIAL_HUD);
  const [endResult, setEndResult] = useState<GameEndResult | null>(null);
  const [muted, setMuted] = useState<boolean>(() => sfx.isMuted());
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const controllerRef = useRef<GameSessionController | null>(null);
  const gameOverAtRef = useRef<number>(0);
  const navTokenRef = useRef<number>(0);

  // Initial app boot loader (waits for fonts + brief minimum beat)
  useEffect(() => {
    const token = ++navTokenRef.current;
    let active = true;
    const fontsReady =
      typeof document !== 'undefined' && 'fonts' in document
        ? Promise.race([document.fonts.ready, waitMs(1200)])
        : Promise.resolve();

    void runnerAssetsReady();

    void Promise.all([fontsReady, waitMs(420)]).then(() => {
      if (active && navTokenRef.current === token) {
        setIsLoading(false);
      }
    });

    return () => {
      active = false;
    };
  }, []);

  const handleToggleMute = useCallback(() => {
    const nextMuted = sfx.toggleMute();
    setMuted(nextMuted);
    setSaveState(loadSaveState());
  }, []);

  const handleSelectCharacter = useCallback((character: RunnerCharacter) => {
    sfx.click();
    setSaveState(setSelectedCharacter(character));
  }, []);

  const handleSelectGame = useCallback(async (entry: GameCatalogEntry) => {
    if (entry.status !== 'playable') return;
    const current = loadSaveState();
    const cost = entry.unlockKafals ?? 0;
    if (cost > 0 && !current.unlockedGames.includes(entry.id)) {
      return;
    }

    sfx.unlock();
    sfx.click();
    const token = ++navTokenRef.current;
    setIsLoading(true);

    try {
      const waitAssets =
        entry.id === 'kafal-runner' || entry.id === 'bhag-dida'
          ? Promise.race([runnerAssetsReady(), waitMs(2500)])
          : Promise.resolve();
      const [loadedModule] = await Promise.all([
        entry.load(),
        waitAssets,
        waitMs(380),
      ]);
      if (navTokenRef.current !== token) return;

      const updated = setLastPlayedGame(loadedModule.id);
      setSaveState(updated);
      setActiveGame(loadedModule);
      setEndResult(null);
      setHud({
        score: 0,
        kafals: 0,
        bestScore: updated.highScores[loadedModule.id] ?? 0,
        distance: 0,
        speedMultiplier: 1,
      });
      setGameStatus('idle');
      setScreen('game');

      window.requestAnimationFrame(() => {
        if (navTokenRef.current === token) {
          setIsLoading(false);
        }
      });
    } catch {
      if (navTokenRef.current === token) {
        setIsLoading(false);
      }
    }
  }, []);

  const handleUnlockGame = useCallback((entry: GameCatalogEntry) => {
    const cost = entry.unlockKafals ?? 0;
    sfx.unlock();
    const { state, unlocked } = unlockGameWithKafals(entry.id, cost);
    setSaveState(state);
    if (unlocked) {
      sfx.milestone();
    }
  }, []);

  const handleBackToHub = useCallback(() => {
    sfx.click();
    const token = ++navTokenRef.current;
    setIsLoading(true);

    controllerRef.current?.destroy();
    controllerRef.current = null;
    setActiveGame(null);
    setEndResult(null);
    setGameStatus('idle');
    setScreen('hub');
    setSaveState(loadSaveState());

    void waitMs(320).then(() => {
      if (navTokenRef.current === token) {
        setIsLoading(false);
      }
    });
  }, []);

  const handleRestart = useCallback(() => {
    sfx.unlock();
    setEndResult(null);
    setGameStatus('playing');
    controllerRef.current?.restart();
  }, []);

  const handleTogglePause = useCallback(() => {
    if (!controllerRef.current) return;
    sfx.click();
    setGameStatus((prev) => {
      if (prev === 'playing') {
        controllerRef.current?.pause();
        return 'paused';
      }
      if (prev === 'paused') {
        controllerRef.current?.resume();
        return 'playing';
      }
      return prev;
    });
  }, []);

  useEffect(() => {
    if (screen !== 'game' || !activeGame || !canvasRef.current) return;

    const initialBest = loadSaveState().highScores[activeGame.id] ?? 0;

    const controller = activeGame.mount(
      canvasRef.current,
      {
        onHudUpdate: (snapshot) => {
          setHud(snapshot);
          setGameStatus((curr) =>
            curr === 'idle' && snapshot.score > 0 ? 'playing' : curr,
          );
        },
        onKafalCollect: (amount) => {
          const next = addKafals(amount);
          setSaveState(next);
        },
        onGameOver: (result) => {
          gameOverAtRef.current = performance.now();
          const { state, isNewHighScore } = updateHighScore(
            activeGame.id,
            result.score,
          );
          setSaveState(state);
          setEndResult({
            ...result,
            isNewHighScore,
          });
          setGameStatus('gameover');
        },
      },
      initialBest,
    );

    controllerRef.current = controller;

    const canvasEl = canvasRef.current;
    const markPlayingOnPointer = () => {
      setGameStatus((prev) => (prev === 'idle' ? 'playing' : prev));
    };
    canvasEl.addEventListener('pointerdown', markPlayingOnPointer);

    return () => {
      canvasEl.removeEventListener('pointerdown', markPlayingOnPointer);
      controller.destroy();
      controllerRef.current = null;
    };
  }, [screen, activeGame]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isLoading) return;

      if (e.code === 'KeyM') {
        e.preventDefault();
        handleToggleMute();
        return;
      }

      if (screen !== 'game') return;

      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (gameStatus === 'playing' || gameStatus === 'paused') {
          e.preventDefault();
          handleTogglePause();
          return;
        }
      }

      if (
        e.code === 'KeyR' &&
        (gameStatus === 'gameover' || gameStatus === 'paused')
      ) {
        e.preventDefault();
        handleRestart();
        return;
      }

      if (
        (e.code === 'Space' || e.code === 'Enter') &&
        gameStatus === 'gameover' &&
        performance.now() - gameOverAtRef.current > 450
      ) {
        e.preventDefault();
        handleRestart();
        return;
      }

      if (
        (e.code === 'Space' ||
          e.code === 'ArrowUp' ||
          e.code === 'KeyW' ||
          e.code === 'ArrowLeft' ||
          e.code === 'ArrowRight' ||
          e.code === 'KeyA' ||
          e.code === 'KeyD') &&
        gameStatus === 'idle'
      ) {
        setGameStatus('playing');
      }

      controllerRef.current?.handleKeyDown?.(e);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (screen !== 'game') return;
      controllerRef.current?.handleKeyUp?.(e);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [isLoading, screen, gameStatus, handleToggleMute, handleTogglePause, handleRestart]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden && screen === 'game' && gameStatus === 'playing') {
        controllerRef.current?.pause();
        setGameStatus('paused');
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [screen, gameStatus]);

  const activeBestScore = activeGame
    ? Math.max(hud.bestScore, saveState.highScores[activeGame.id] ?? 0)
    : 0;

  return (
    <>
      {isLoading ? <DidaLoader /> : null}
      <GameShell
      screen={screen}
      gameTitle={activeGame?.title}
      gameStatus={gameStatus}
      hud={{ ...hud, bestScore: activeBestScore }}
      totalKafals={saveState.totalKafals}
      muted={muted}
      onToggleMute={handleToggleMute}
      onTogglePause={handleTogglePause}
      onRestart={handleRestart}
      onBackToHub={handleBackToHub}
    >
      {screen === 'hub' ? (
        <HubOverlay
          games={GAME_REGISTRY}
          saveState={saveState}
          onSelectGame={handleSelectGame}
          onUnlockGame={handleUnlockGame}
          onSelectCharacter={handleSelectCharacter}
        />
      ) : (
        <div className="relative w-full h-full flex flex-col items-center justify-center p-2 sm:p-4 gap-2 sm:gap-3">
          {/* Active 16-bit Stage: portrait arcade cabinet for Khet Bacha, 16:10 on desktop for others */}
          <div
            className={`aipan-stage relative rounded-lg bg-[#12110F] flex items-center justify-center overflow-hidden ${
              activeGame?.id === 'khet-bacha'
                ? 'flex-1 min-h-0 w-full max-w-[420px] sm:flex-none sm:h-[calc(100%-2.5rem)] sm:w-auto sm:aspect-[360/676]'
                : 'flex-1 min-h-0 w-full sm:flex-none sm:max-w-4xl sm:aspect-[16/10] sm:max-h-[calc(100%-2.5rem)]'
            }`}
          >
            <canvas
              ref={canvasRef}
              className="w-full h-full pixelated block touch-none cursor-pointer"
            />
          </div>

          {/* Compact below-stage controls & telemetry */}
          <div
            className={`shrink-0 w-full flex items-center justify-between gap-2 text-xs text-[#857E73] px-1 ${
              activeGame?.id === 'khet-bacha' ? 'max-w-[420px] sm:max-w-md' : 'sm:max-w-4xl'
            }`}
          >
            <span className="truncate">{activeGame?.controlsHint}</span>
            <div className="shrink-0 flex items-center gap-3 sm:gap-4 font-mono-num text-[#ABA396]">
              {activeGame?.id === 'kafal-runner' ||
              activeGame?.id === 'bhag-dida' ||
              activeGame?.id === 'khet-bacha' ? (
                <button
                  type="button"
                  onClick={() =>
                    handleSelectCharacter(
                      (saveState.selectedCharacter ?? 'dida') === 'dida' ? 'dadi' : 'dida',
                    )
                  }
                  className="ui-control px-2 py-0.5 rounded bg-[#272420] hover:bg-[#312D28] border border-[#EFE9DE]/12 text-[#EFE9DE] capitalize cursor-pointer"
                  title="Switch character between Dida and Dadi"
                >
                  {saveState.selectedCharacter ?? 'dida'}
                </button>
              ) : null}
              <span>
                {activeGame?.id === 'aipan-breaker' || activeGame?.id === 'khet-bacha'
                  ? `Wave ${hud.distance ?? 1}`
                  : `${hud.distance ?? 0} m`}
              </span>
              <span>{hud.speedMultiplier ?? 1}x</span>
            </div>
          </div>

          {gameStatus === 'gameover' && endResult && activeGame ? (
            <EndOverlay
              gameTitle={activeGame.title}
              result={endResult}
              bestScore={activeBestScore}
              totalKafals={saveState.totalKafals}
              character={saveState.selectedCharacter ?? 'dida'}
              onRestart={handleRestart}
              onBackToHub={handleBackToHub}
            />
          ) : null}
        </div>
      )}
    </GameShell>
    </>
  );
};

export default App;
