import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GAME_REGISTRY } from './games/registry';
import { sfx } from './shared/audio';
import {
  addKafals,
  loadSaveState,
  setLastPlayedGame,
  unlockGameWithKafals,
  updateHighScore,
} from './shared/storage';
import type {
  GameEndResult,
  GameHudSnapshot,
  GameModule,
  GameSessionController,
  GameStatus,
  SaveState,
} from './shared/types';
import { EndOverlay } from './shared/ui/EndOverlay';
import { GameShell } from './shared/ui/GameShell';
import { HubOverlay } from './shared/ui/HubOverlay';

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

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const controllerRef = useRef<GameSessionController | null>(null);
  const gameOverAtRef = useRef<number>(0);

  const handleToggleMute = useCallback(() => {
    const nextMuted = sfx.toggleMute();
    setMuted(nextMuted);
    setSaveState(loadSaveState());
  }, []);

  const handleSelectGame = useCallback((game: GameModule) => {
    if (game.status !== 'playable') return;
    const current = loadSaveState();
    const cost = game.unlockKafals ?? 0;
    if (cost > 0 && !current.unlockedGames.includes(game.id)) {
      return;
    }
    sfx.unlock();
    sfx.click();
    const updated = setLastPlayedGame(game.id);
    setSaveState(updated);
    setActiveGame(game);
    setEndResult(null);
    setHud({
      score: 0,
      kafals: 0,
      bestScore: updated.highScores[game.id] ?? 0,
      distance: 0,
      speedMultiplier: 1,
    });
    setGameStatus('idle');
    setScreen('game');
  }, []);

  const handleUnlockGame = useCallback((game: GameModule) => {
    const cost = game.unlockKafals ?? 0;
    sfx.unlock();
    const { state, unlocked } = unlockGameWithKafals(game.id, cost);
    setSaveState(state);
    if (unlocked) {
      sfx.milestone();
    }
  }, []);

  const handleBackToHub = useCallback(() => {
    sfx.click();
    controllerRef.current?.destroy();
    controllerRef.current = null;
    setActiveGame(null);
    setEndResult(null);
    setGameStatus('idle');
    setScreen('hub');
    setSaveState(loadSaveState());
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
  }, [screen, gameStatus, handleToggleMute, handleTogglePause, handleRestart]);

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
        />
      ) : (
        <div className="relative w-full h-full flex flex-col items-center justify-center p-2 sm:p-4 gap-2 sm:gap-3">
          {/* Active 16-bit Stage: fills vertical height on mobile portrait, framed 16:10 on desktop */}
          <div className="aipan-stage relative flex-1 min-h-0 w-full sm:flex-none sm:max-w-4xl sm:aspect-[16/10] sm:max-h-[calc(100%-2.5rem)] rounded-lg bg-[#12110F] flex items-center justify-center overflow-hidden">
            <canvas
              ref={canvasRef}
              className="w-full h-full pixelated block touch-none cursor-pointer"
            />
          </div>

          {/* Compact below-stage controls & telemetry */}
          <div className="shrink-0 w-full sm:max-w-4xl flex items-center justify-between gap-2 text-xs text-[#857E73] px-1">
            <span className="truncate">{activeGame?.controlsHint}</span>
            <div className="shrink-0 flex items-center gap-3 sm:gap-4 font-mono-num text-[#ABA396]">
              <span>
                {activeGame?.id === 'aipan-breaker'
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
              onRestart={handleRestart}
              onBackToHub={handleBackToHub}
            />
          ) : null}
        </div>
      )}
    </GameShell>
  );
};

export default App;
