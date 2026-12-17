import React from 'react';
import type { GameEndResult } from '../types';
import { DidaPortrait } from './DidaPortrait';
import { HomeIcon, KafalIcon, PlayIcon, TrophyIcon } from './PixelIcons';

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
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0d0814]/82 backdrop-blur-[2px] p-4">
      <div className="aipan-frame w-full max-w-sm bg-[#1f1630] p-5 text-center">
        <div className="flex flex-col items-center mb-3">
          <div className="p-2.5 bg-[#140e1f] border-2 border-[#fff6e5]/40 mb-3">
            <DidaPortrait
              state={result.isNewHighScore ? 'jump' : 'hurt'}
              pixelSize={3}
            />
          </div>

          {result.isNewHighScore ? (
            <div className="px-2.5 py-1 mb-2 bg-[#F4B41A] text-[#160F1D] font-pixel text-[9px] animate-bounce">
              NEW RECORD! SHABASH!
            </div>
          ) : null}

          <h2 className="font-pixel text-sm sm:text-base text-[#fff6e5]">
            TRAIL ENDED
          </h2>
          <p className="font-retro text-lg text-[#b8a9d1] mt-0.5">
            {gameTitle}
          </p>
        </div>

        {/* Stats box */}
        <div className="grid grid-cols-2 gap-2.5 mb-4 p-3 bg-[#140e1f] border-2 border-[#3b2957] text-left">
          <div>
            <div className="font-pixel text-[8px] text-[#9b8bb8] mb-1">SCORE</div>
            <div className="font-pixel text-xs sm:text-sm text-[#fff6e5] tabular-nums">
              {result.score}
            </div>
          </div>

          <div>
            <div className="font-pixel text-[8px] text-[#F4B41A] mb-1 flex items-center gap-1">
              <TrophyIcon className="w-3 h-3" /> BEST
            </div>
            <div className="font-pixel text-xs sm:text-sm text-[#F4B41A] tabular-nums">
              {bestScore}
            </div>
          </div>

          <div>
            <div className="font-pixel text-[8px] text-[#ff8596] mb-1">RUN KAFALS</div>
            <div className="font-pixel text-xs sm:text-sm text-[#ff8596] flex items-center gap-1 tabular-nums">
              <KafalIcon className="w-3.5 h-3.5" /> +{result.kafals}
            </div>
          </div>

          <div>
            <div className="font-pixel text-[8px] text-[#9b8bb8] mb-1">BASKET TOTAL</div>
            <div className="font-pixel text-xs sm:text-sm text-[#d8cbe8] tabular-nums">
              {totalKafals}
            </div>
          </div>
        </div>

        {result.summary ? (
          <p className="font-retro text-lg text-[#d8cbe8] mb-4">{result.summary}</p>
        ) : null}

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onRestart}
            className="pixel-btn w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-[#4C8C4A] hover:bg-[#5ca357] font-pixel text-xs text-[#fff6e5] cursor-pointer"
          >
            <PlayIcon className="w-3.5 h-3.5" />
            RUN AGAIN
          </button>

          <button
            type="button"
            onClick={onBackToHub}
            className="pixel-btn w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-[#2d1f45] hover:bg-[#3c2a5c] font-pixel text-[10px] text-[#fff6e5] cursor-pointer"
          >
            <HomeIcon className="w-3.5 h-3.5" />
            VILLAGE HUB
          </button>
        </div>
      </div>
    </div>
  );
};
