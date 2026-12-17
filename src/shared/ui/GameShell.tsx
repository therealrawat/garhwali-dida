import React from 'react';
import type { GameHudSnapshot, GameStatus } from '../types';
import {
  HomeIcon,
  KafalIcon,
  PauseIcon,
  PlayIcon,
  SpeakerOffIcon,
  SpeakerOnIcon,
  TrophyIcon,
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
      className="relative flex flex-col h-[100dvh] w-full overflow-hidden bg-[#140e1f] text-[#fff6e5]"
      style={{
        paddingTop: 'env(safe-area-inset-top)',
        paddingBottom: 'env(safe-area-inset-bottom)',
        paddingLeft: 'env(safe-area-inset-left)',
        paddingRight: 'env(safe-area-inset-right)',
      }}
    >
      {/* Subtle Aipan-inspired top decorative ribbon */}
      <div className="h-1.5 w-full bg-gradient-to-r from-[#8C1C24] via-[#F4B41A] to-[#8C1C24] shrink-0" />

      {/* Top HUD / Arcade Bar */}
      <header className="shrink-0 z-20 flex items-center justify-between gap-2 px-3 py-2 bg-[#1c132b]/95 border-b-2 border-[#3b2957]">
        <div className="flex items-center gap-2 min-w-0">
          {isInGame ? (
            <button
              type="button"
              onClick={onBackToHub}
              className="pixel-btn flex items-center gap-1.5 px-2.5 py-1.5 bg-[#2d1f45] hover:bg-[#3c2a5c] text-[#fff6e5] text-[10px] font-pixel"
              title="Back to Village Hub"
              aria-label="Back to Village Hub"
            >
              <HomeIcon className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">HUB</span>
            </button>
          ) : (
            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex items-center justify-center px-2 py-1 bg-[#8C1C24] border-2 border-[#fff6e5] font-pixel text-[9px] sm:text-[10px] tracking-wider text-[#F4B41A]">
                16-BIT
              </span>
              <span className="font-pixel text-[11px] sm:text-xs truncate text-[#fff6e5]">
                GARHWALI DIDA
              </span>
            </div>
          )}

          {isInGame && gameTitle && (
            <span className="hidden md:inline font-pixel text-[10px] text-[#F4B41A] truncate ml-1">
              {gameTitle}
            </span>
          )}
        </div>

        {/* Center Live HUD stats when playing */}
        {isInGame ? (
          <div className="flex items-center gap-2.5 sm:gap-4 font-pixel text-[10px] sm:text-xs">
            <div className="flex flex-col items-end sm:flex-row sm:items-center sm:gap-1.5">
              <span className="text-[8px] sm:text-[9px] text-[#b8a9d1]">SCORE</span>
              <span className="text-[#fff6e5] tabular-nums">
                {String(hud.score).padStart(5, '0')}
              </span>
            </div>

            <div className="hidden sm:flex items-center gap-1 text-[#F4B41A]">
              <TrophyIcon className="w-3.5 h-3.5" />
              <span className="tabular-nums">{String(hud.bestScore).padStart(5, '0')}</span>
            </div>

            <div className="flex items-center gap-1 px-2 py-1 bg-[#291a3d] border border-[#563d7d]">
              <KafalIcon className="w-3.5 h-3.5" />
              <span className="text-[#ff8596] tabular-nums">+{hud.kafals}</span>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 px-2.5 py-1 bg-[#291a3d] border-2 border-[#F4B41A]/70 font-pixel text-[10px]">
            <KafalIcon className="w-4 h-4" />
            <span className="text-[#F4B41A] tabular-nums">{totalKafals}</span>
            <span className="hidden sm:inline text-[#d8cbe8] text-[9px]">KAFALS</span>
          </div>
        )}

        {/* Right Controls: Pause & Mute */}
        <div className="flex items-center gap-2 shrink-0">
          {isInGame && (gameStatus === 'playing' || gameStatus === 'paused') && (
            <button
              type="button"
              onClick={onTogglePause}
              className="pixel-btn flex items-center justify-center p-2 bg-[#2d1f45] hover:bg-[#3c2a5c] text-[#fff6e5]"
              title={gameStatus === 'paused' ? 'Resume (P)' : 'Pause (P)'}
              aria-label={gameStatus === 'paused' ? 'Resume game' : 'Pause game'}
            >
              {gameStatus === 'paused' ? (
                <PlayIcon className="w-3.5 h-3.5 text-[#72B043]" />
              ) : (
                <PauseIcon className="w-3.5 h-3.5 text-[#F4B41A]" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onToggleMute}
            className="pixel-btn flex items-center justify-center p-2 bg-[#2d1f45] hover:bg-[#3c2a5c] text-[#fff6e5]"
            title={muted ? 'Unmute Audio (M)' : 'Mute Audio (M)'}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          >
            {muted ? (
              <SpeakerOffIcon className="w-3.5 h-3.5 text-[#ff8596]" />
            ) : (
              <SpeakerOnIcon className="w-3.5 h-3.5 text-[#72B043]" />
            )}
          </button>
        </div>
      </header>

      {/* Main Stage */}
      <main className="relative flex-1 min-h-0 flex items-center justify-center overflow-hidden">
        {children}

        {/* Pause Modal */}
        {isInGame && gameStatus === 'paused' && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0d0814]/80 backdrop-blur-[2px] p-4">
            <div className="aipan-frame w-full max-w-xs bg-[#1f1630] p-5 text-center">
              <p className="font-pixel text-sm text-[#F4B41A] mb-2">PAUSED</p>
              <p className="font-retro text-xl text-[#d8cbe8] mb-5">
                Rest a moment on the chaukhat, Dida!
              </p>
              <div className="flex flex-col gap-3">
                <button
                  type="button"
                  onClick={onTogglePause}
                  className="pixel-btn w-full py-2.5 px-4 bg-[#4C8C4A] hover:bg-[#5ca35a] font-pixel text-xs text-[#fff6e5]"
                >
                  RESUME
                </button>
                <button
                  type="button"
                  onClick={onRestart}
                  className="pixel-btn w-full py-2.5 px-4 bg-[#8C1C24] hover:bg-[#a6232d] font-pixel text-xs text-[#fff6e5]"
                >
                  RESTART RUN
                </button>
                <button
                  type="button"
                  onClick={onBackToHub}
                  className="pixel-btn w-full py-2.5 px-4 bg-[#2d1f45] hover:bg-[#3c2a5c] font-pixel text-xs text-[#fff6e5]"
                >
                  VILLAGE HUB
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
