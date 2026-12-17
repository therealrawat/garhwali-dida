import React from 'react';
import type { GameHudSnapshot, GameStatus } from '../types';
import {
  HomeIcon,
  KafalIcon,
  PauseIcon,
  PlayIcon,
  SpeakerOffIcon,
  SpeakerOnIcon,
} from './PixelIcons';

interface GameShellProps {
  screen: 'hub' | 'game';
  gameTitle?: string;
  gameStatus: GameStatus;
  hud: GameHudSnapshot;
  totalKafals: number;
  muted: boolean;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onRestart: () => void;
  onBackToHub: () => void;
  children: React.ReactNode;
}

export const GameShell: React.FC<GameShellProps> = ({
  screen,
  gameTitle,
  gameStatus,
  hud,
  totalKafals,
  muted,
  onToggleMute,
  onTogglePause,
  onRestart,
  onBackToHub,
  children,
}) => {
  const isInGame = screen === 'game';

  return (
    <div
      className="relative flex flex-col h-[100dvh] w-full overflow-hidden bg-[#161513] text-[#EFE9DE] pb-[env(safe-area-inset-bottom)]"
      style={{
        paddingTop: 'env(safe-area-inset-top)',
        paddingLeft: 'env(safe-area-inset-left)',
        paddingRight: 'env(safe-area-inset-right)',
      }}
    >
      {/* Top Bar */}
      <header className="shrink-0 z-20 h-12 sm:h-14 px-3 sm:px-4 flex items-center justify-between gap-3 sm:gap-4 bg-[#12110F] border-b border-[#EFE9DE]/10">
        <div className="flex items-center gap-3 min-w-0">
          {isInGame ? (
            <button
              type="button"
              onClick={onBackToHub}
              className="ui-control h-9 px-3 flex items-center gap-2 rounded-lg bg-[#272420] hover:bg-[#312D28] border border-[#EFE9DE]/12 text-sm font-medium text-[#EFE9DE] cursor-pointer"
              title="Back to village hub"
              aria-label="Back to village hub"
            >
              <HomeIcon className="w-4 h-4 text-[#ABA396]" />
              <span className="hidden sm:inline">Hub</span>
            </button>
          ) : (
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full bg-[#9E2A2B] shrink-0" aria-hidden="true" />
              <span className="text-sm sm:text-base font-medium tracking-tight text-[#EFE9DE] truncate">
                Garhwali Dida
              </span>
            </div>
          )}

          {isInGame && gameTitle ? (
            <span className="hidden md:inline text-sm font-medium text-[#ABA396] truncate">
              {gameTitle}
            </span>
          ) : null}
        </div>

        {/* Center Live HUD or Global Kafal Basket */}
        {isInGame ? (
          <div className="flex items-center gap-4 sm:gap-6 text-sm">
            <div className="flex items-baseline gap-2">
              <span className="text-xs text-[#857E73]">Score</span>
              <span className="font-mono-num font-medium text-[#EFE9DE]">
                {hud.score.toLocaleString()}
              </span>
            </div>

            <div className="hidden sm:flex items-baseline gap-2">
              <span className="text-xs text-[#857E73]">Best</span>
              <span className="font-mono-num font-medium text-[#ABA396]">
                {hud.bestScore.toLocaleString()}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <KafalIcon className="w-4 h-4" />
              <span className="font-mono-num font-medium text-[#EFE9DE]">
                +{hud.kafals.toLocaleString()}
              </span>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-sm">
            <KafalIcon className="w-4 h-4" />
            <span className="font-mono-num font-medium text-[#EFE9DE]">
              {totalKafals.toLocaleString()}
            </span>
            <span className="hidden sm:inline text-xs text-[#857E73]">kafals</span>
          </div>
        )}

        {/* Right Controls */}
        <div className="flex items-center gap-2 shrink-0">
          {isInGame && (gameStatus === 'playing' || gameStatus === 'paused') ? (
            <button
              type="button"
              onClick={onTogglePause}
              className="ui-control w-9 h-9 flex items-center justify-center rounded-lg bg-[#272420] hover:bg-[#312D28] border border-[#EFE9DE]/12 text-[#EFE9DE] cursor-pointer"
              title={gameStatus === 'paused' ? 'Resume (P)' : 'Pause (P)'}
              aria-label={gameStatus === 'paused' ? 'Resume game' : 'Pause game'}
            >
              {gameStatus === 'paused' ? (
                <PlayIcon className="w-4 h-4 text-[#4CC38A]" />
              ) : (
                <PauseIcon className="w-4 h-4 text-[#ABA396]" />
              )}
            </button>
          ) : null}

          <button
            type="button"
            onClick={onToggleMute}
            className="ui-control w-9 h-9 flex items-center justify-center rounded-lg bg-[#272420] hover:bg-[#312D28] border border-[#EFE9DE]/12 text-[#EFE9DE] cursor-pointer"
            title={muted ? 'Unmute audio (M)' : 'Mute audio (M)'}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          >
            {muted ? (
              <SpeakerOffIcon className="w-4 h-4 text-[#E5484D]" />
            ) : (
              <SpeakerOnIcon className="w-4 h-4 text-[#ABA396]" />
            )}
          </button>
        </div>
      </header>

      {/* Main Viewport */}
      <main className="relative flex-1 min-h-0 w-full flex flex-col items-center justify-center overflow-hidden">
        {children}

        {/* Pause Modal */}
        {isInGame && gameStatus === 'paused' ? (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#12110F]/85 p-4">
            <div className="w-full max-w-xs rounded-xl bg-[#1D1B18] border border-[#EFE9DE]/12 p-6 text-center">
              <h2 className="text-lg font-medium text-[#EFE9DE] mb-1">Paused</h2>
              <p className="text-sm text-[#ABA396] mb-6">
                Take a breath on the chaukhat
              </p>

              <div className="flex flex-col gap-3">
                <button
                  type="button"
                  onClick={onTogglePause}
                  className="ui-control w-full h-11 px-4 rounded-lg bg-[#9E2A2B] hover:bg-[#B23334] text-sm font-medium text-[#EFE9DE] cursor-pointer"
                >
                  Resume
                </button>
                <button
                  type="button"
                  onClick={onRestart}
                  className="ui-control w-full h-11 px-4 rounded-lg bg-[#272420] hover:bg-[#312D28] border border-[#EFE9DE]/12 text-sm font-medium text-[#EFE9DE] cursor-pointer"
                >
                  Restart run
                </button>
                <button
                  type="button"
                  onClick={onBackToHub}
                  className="ui-control w-full h-11 px-4 rounded-lg bg-transparent hover:bg-[#272420] text-sm font-medium text-[#ABA396] hover:text-[#EFE9DE] cursor-pointer"
                >
                  Back to hub
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
};
