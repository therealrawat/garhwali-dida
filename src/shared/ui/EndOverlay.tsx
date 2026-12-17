import React from 'react';
import type { GameEndResult } from '../types';
import { DidaPortrait } from './DidaPortrait';
import { HomeIcon, KafalIcon, PlayIcon } from './PixelIcons';

interface EndOverlayProps {
  gameTitle: string;
  result: GameEndResult;
  bestScore: number;
  totalKafals: number;
  onRestart: () => void;
  onBackToHub: () => void;
}

export const EndOverlay: React.FC<EndOverlayProps> = ({
  gameTitle,
  result,
  bestScore,
  totalKafals,
  onRestart,
  onBackToHub,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#12110F]/85 p-4"
      style={{
        paddingTop: 'max(1rem, env(safe-area-inset-top))',
        paddingBottom: 'max(1rem, env(safe-area-inset-bottom))',
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Run complete"
    >
      <div className="w-full max-w-sm max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-xl bg-[#1D1B18] border border-[#EFE9DE]/12 p-4 sm:p-6">
        <div className="flex items-center gap-3 sm:gap-4 mb-4 sm:mb-5">
          <div className="shrink-0 p-2 rounded-lg bg-[#161513] border border-[#EFE9DE]/10">
            <DidaPortrait
              state={result.isNewHighScore ? 'jump' : 'hurt'}
              pixelSize={2}
            />
          </div>

          <div className="min-w-0">
            {result.badgeText || result.isNewHighScore ? (
              <div className="flex flex-wrap items-center gap-2 mb-1">
                {result.badgeText ? (
                  <span className="inline-block px-2 py-0.5 rounded bg-[#272420] border border-[#9E2A2B]/70 font-mono-num text-xs font-medium text-[#EFE9DE]">
                    {result.badgeText}
                  </span>
                ) : null}
                {result.isNewHighScore ? (
                  <span className="inline-block px-2 py-0.5 rounded bg-[#9E2A2B] text-xs font-medium text-[#EFE9DE]">
                    New high score
                  </span>
                ) : null}
              </div>
            ) : null}
            <h2 className="text-base sm:text-lg font-medium text-[#EFE9DE]">
              Run complete
            </h2>
            <p className="text-xs text-[#857E73]">{gameTitle}</p>
          </div>
        </div>

        {/* Tabular Stats */}
        <div className="grid grid-cols-2 gap-3 sm:gap-4 p-3 sm:p-4 mb-3 sm:mb-4 rounded-lg bg-[#161513] border border-[#EFE9DE]/10">
          <div>
            <div className="text-xs text-[#857E73]">Score</div>
            <div className="font-mono-num text-base sm:text-lg font-medium text-[#EFE9DE] mt-0.5 sm:mt-1">
              {result.score.toLocaleString()}
            </div>
          </div>

          <div>
            <div className="text-xs text-[#857E73]">Best</div>
            <div className="font-mono-num text-base sm:text-lg font-medium text-[#ABA396] mt-0.5 sm:mt-1">
              {bestScore.toLocaleString()}
            </div>
          </div>

          <div>
            <div className="text-xs text-[#857E73]">Run kafals</div>
            <div className="font-mono-num text-sm sm:text-base font-medium text-[#EFE9DE] flex items-center gap-2 mt-0.5 sm:mt-1">
              <KafalIcon className="w-4 h-4" />
              <span>+{result.kafals.toLocaleString()}</span>
            </div>
          </div>

          <div>
            <div className="text-xs text-[#857E73]">Total basket</div>
            <div className="font-mono-num text-sm sm:text-base font-medium text-[#ABA396] mt-0.5 sm:mt-1">
              {totalKafals.toLocaleString()}
            </div>
          </div>
        </div>

        {result.summary ? (
          <p className="text-xs sm:text-sm text-[#ABA396] mb-4 sm:mb-5">
            {result.summary}
          </p>
        ) : null}

        <div className="flex flex-col gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onRestart}
            className="ui-control w-full h-10 sm:h-11 px-4 rounded-lg bg-[#9E2A2B] hover:bg-[#B23334] flex items-center justify-center gap-2 text-sm font-medium text-[#EFE9DE] cursor-pointer"
          >
            <PlayIcon className="w-4 h-4" />
            <span>Play again</span>
          </button>

          <button
            type="button"
            onClick={onBackToHub}
            className="ui-control w-full h-10 sm:h-11 px-4 rounded-lg bg-[#272420] hover:bg-[#312D28] border border-[#EFE9DE]/12 flex items-center justify-center gap-2 text-sm font-medium text-[#EFE9DE] cursor-pointer"
          >
            <HomeIcon className="w-4 h-4 text-[#ABA396]" />
            <span>Back to hub</span>
          </button>
        </div>
      </div>
    </div>
  );
};
