import React from 'react';

interface GameLoaderProps {
  title: string;
  loaded: number;
  total: number;
}

export const GameLoader: React.FC<GameLoaderProps> = ({
  title,
  loaded,
  total,
}) => {
  const safeTotal = Math.max(1, total);
  const clampedLoaded = Math.min(safeTotal, Math.max(0, loaded));
  const percent = Math.round((clampedLoaded / safeTotal) * 100);

  return (
    <div
      className="w-full h-full flex items-center justify-center p-4 bg-[#161513]"
      role="status"
      aria-live="polite"
      aria-label={`Loading ${title}`}
    >
      <div className="w-full max-w-xs rounded-xl bg-[#1D1B18] border border-[#EFE9DE]/12 p-6 flex flex-col gap-4">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-base font-medium text-[#EFE9DE] truncate">
            {title}
          </h2>
          <span className="font-mono-num text-xs text-[#ABA396] shrink-0">
            {clampedLoaded}/{safeTotal}
          </span>
        </div>

        <div className="w-full h-2 rounded bg-[#12110F] border border-[#EFE9DE]/10 overflow-hidden">
          <div
            className="w-full h-full bg-[#9E2A2B] origin-left transition-transform duration-150 ease-out"
            style={{ transform: `scaleX(${percent / 100})` }}
          />
        </div>

        <div className="flex items-center justify-between text-xs text-[#857E73]">
          <span>Loading assets</span>
          <span className="font-mono-num">{percent}%</span>
        </div>
      </div>
    </div>
  );
};
