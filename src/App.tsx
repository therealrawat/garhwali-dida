import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameLoader } from './components/GameLoader';
import { NetworkHudOverlay } from './games/network/NetworkHudOverlay';
import { GAME_REGISTRY } from './games/registry';
import { loadGameAssets } from './shared/assetLoader';
import { sfx } from './shared/audio';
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
  const [selectedEntry, setSelectedEntry] = useState<GameCatalogEntry | null>(null);
  const [activeGame, setActiveGame] = useState<GameModule | null>(null);
  const [loadState, setLoadState] = useState<{
    status: 'loading' | 'finishing' | 'ready';
    loaded: number;
    total: number;
  }>({ status: 'ready', loaded: 1, total: 1 });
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

  const clearActiveCanvas = useCallback(() => {
    const canvasEl = canvasRef.current;
    if (!canvasEl) return;
    const ctx = canvasEl.getContext('2d');
    ctx?.clearRect(0, 0, canvasEl.width, canvasEl.height);
  }, []);

  const handleSelectGame = useCallback(
    (entry: GameCatalogEntry) => {
      if (entry.status !== 'playable') return;
      const current = loadSaveState();
      const cost = entry.unlockKafals ?? 0;
      if (cost > 0 && !current.unlockedGames.includes(entry.id)) {
        return;
      }

      sfx.unlock();
      sfx.click();
      ++navTokenRef.current;

      // Immediately tear down and clear any previous game canvas before loading the next
      controllerRef.current?.destroy();
      controllerRef.current = null;
      clearActiveCanvas();
      setActiveGame(null);
      setEndResult(null);
      setGameStatus('idle');
      setLoadState({ status: 'loading', loaded: 0, total: 1 });
      setSelectedEntry(entry);
      setHud({
        score: 0,
        kafals: 0,
        bestScore: current.highScores[entry.id] ?? 0,
        distance: 0,
        speedMultiplier: 1,
      });
      setScreen('game');
    },
    [clearActiveCanvas],
  );

  // Per-game lazy module + asset loader gate (cancels stale loads if gameId changes mid-load)
  useEffect(() => {
    if (screen !== 'game' || !selectedEntry) return;
    let cancelled = false;

    const loadAll = async () => {
      try {
        const [loadedModule] = await Promise.all([
          selectedEntry.load(),
          loadGameAssets(selectedEntry.id, (loaded, total) => {
            if (!cancelled) {
              setLoadState({ status: 'loading', loaded, total });
            }
          }),
        ]);
        if (cancelled) return;

        const updated = setLastPlayedGame(loadedModule.id);
        setSaveState(updated);
        setHud({
          score: 0,
          kafals: 0,
          bestScore: updated.highScores[loadedModule.id] ?? 0,
          distance: 0,
          speedMultiplier: 1,
        });
        setActiveGame(loadedModule);
        setLoadState((prev) => ({
          loaded: prev.total,
          total: prev.total,
          status: 'finishing',
        }));

        await waitMs(250);
        if (cancelled) return;

        setLoadState((prev) => ({ ...prev, status: 'ready' }));
      } catch {
        if (!cancelled) {
          setSelectedEntry(null);
          setActiveGame(null);
          setScreen('hub');
        }
      }
    };

    void loadAll();
    return () => {
      cancelled = true;
    };
  }, [screen, selectedEntry]);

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
    clearActiveCanvas();
    setSelectedEntry(null);
    setActiveGame(null);
    setLoadState({ status: 'ready', loaded: 1, total: 1 });
    setEndResult(null);
    setGameStatus('idle');
    setScreen('hub');
    setSaveState(loadSaveState());

    void waitMs(320).then(() => {
      if (navTokenRef.current === token) {
        setIsLoading(false);
      }
    });
  }, [clearActiveCanvas]);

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
    if (
      screen !== 'game' ||
      loadState.status !== 'ready' ||
      !activeGame ||
      !canvasRef.current
    ) {
      return;
    }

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
      const ctx = canvasEl.getContext('2d');
      ctx?.clearRect(0, 0, canvasEl.width, canvasEl.height);
    };
  }, [screen, loadState.status, activeGame]);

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
      gameTitle={selectedEntry?.title ?? activeGame?.title}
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
      ) : loadState.status !== 'ready' || !activeGame ? (
        <GameLoader
          key={selectedEntry?.id ?? 'loader'}
          gameId={selectedEntry?.id}
          title={selectedEntry?.title ?? 'Loading trail'}
          loaded={loadState.loaded}
          total={loadState.total}
          isFinishing={loadState.status === 'finishing'}
        />
      ) : (
        <div className="animate-stage-in relative w-full h-full flex flex-col items-center justify-center p-2 sm:p-4 gap-2 sm:gap-3">
          {/* Active 16-bit Stage: portrait arcade cabinet for Khet Bacha, 16:10 on desktop for others */}
          <div
            className={`aipan-stage relative rounded-lg bg-[#12110F] flex items-center justify-center overflow-hidden ${
              activeGame?.id === 'khet-bacha'
                ? 'flex-1 min-h-0 w-full max-w-[420px] sm:flex-none sm:h-[calc(100%-2.5rem)] sm:w-auto sm:aspect-[360/676]'
                : 'flex-1 min-h-0 w-full sm:flex-none sm:max-w-4xl sm:aspect-[16/10] sm:max-h-[calc(100%-2.5rem)]'
            }`}
          >
            <canvas
              key={activeGame.id}
              ref={canvasRef}
              className="w-full h-full pixelated block touch-none cursor-pointer"
            />
            {activeGame?.id === 'network' ? <NetworkHudOverlay /> : null}
          </div>

          {/* Compact below-stage controls & telemetry */}
          <div
            className={`shrink-0 w-full flex items-center justify-between gap-3 text-xs text-[#857E73] px-1 ${
              activeGame?.id === 'khet-bacha' ? 'max-w-[420px] sm:max-w-md' : 'sm:max-w-4xl'
            }`}
          >
            <span className="truncate">{activeGame?.controlsHint}</span>
            <div className="shrink-0 flex items-center gap-3 sm:gap-4 font-mono-num text-[#ABA396]">
              {activeGame?.id === 'kafal-runner' ||
              activeGame?.id === 'bhag-dida' ||
              activeGame?.id === 'khet-bacha' ||
              activeGame?.id === 'auli-downhill' ||
              activeGame?.id === 'palayan' ||
              activeGame?.id === 'network' ? (
                <button
                  type="button"
                  onClick={() =>
                    handleSelectCharacter(
                      (saveState.selectedCharacter ?? 'dida') === 'dida' ? 'dadi' : 'dida',
                    )
                  }
                  className="ui-control h-8 px-3 rounded-lg bg-[#272420] hover:bg-[#312D28] border border-[#EFE9DE]/12 text-[#EFE9DE] capitalize cursor-pointer"
                  title="Switch character between Dida and Dadi"
                >
                  {saveState.selectedCharacter ?? 'dida'}
                </button>
              ) : null}
              <span>
                {activeGame?.id === 'khet-bacha'
                  ? `Wave ${hud.distance ?? 1}`
                  : activeGame?.id === 'palayan'
                    ? `Season ${hud.distance ?? 1}/3`
                    : activeGame?.id === 'network'
                      ? `${hud.distance ?? 0}%`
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
