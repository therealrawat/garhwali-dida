import React from 'react';
import type { GameModule, SaveState } from '../types';
import { DidaPortrait } from './DidaPortrait';
import { KafalIcon, LockIcon, PlayIcon } from './PixelIcons';

interface HubOverlayProps {
  games: GameModule[];
  saveState: SaveState;
  onSelectGame: (game: GameModule) => void;
}

export const HubOverlay: React.FC<HubOverlayProps> = ({
  games,
  saveState,
  onSelectGame,
}) => {
  const featuredGame = games.find((g) => g.status === 'playable') ?? games[0];
  const upcomingGames = games.filter((g) => g.id !== featuredGame.id);
  const featuredBest = saveState.highScores[featuredGame.id] ?? 0;

  return (
    <div className="w-full h-full overflow-y-auto px-4 py-6 sm:px-6 sm:py-8 flex flex-col items-center">
      <div className="w-full max-w-2xl flex flex-col gap-6 pb-8">
        {/* Product Header with Live Pixel Mascot */}
        <section className="flex items-center gap-4">
          <div className="shrink-0 p-3 rounded-xl bg-[#1D1B18] border border-[#EFE9DE]/10">
            <DidaPortrait state="run" pixelSize={3} />
          </div>

          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-medium tracking-tight text-[#EFE9DE]">
              Garhwali Dida
            </h1>
            <p className="text-sm sm:text-base text-[#ABA396] mt-1">
              Run terraced Himalayan trails and gather wild kafals
            </p>
          </div>
        </section>

        {/* Featured Playable Game Card (Signature Aipan Stage Rule) */}
        <section className="aipan-stage rounded-xl bg-[#1D1B18] p-5 sm:p-6 flex flex-col gap-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-xs text-[#ABA396] mb-2">
                <span className="w-2 h-2 rounded-full bg-[#4CC38A]" aria-hidden="true" />
                <span>{featuredGame.garhwaliSubtitle}</span>
              </div>
              <h2 className="text-lg sm:text-xl font-medium text-[#EFE9DE]">
                {featuredGame.title}
              </h2>
              <p className="text-sm text-[#ABA396] mt-2 leading-relaxed max-w-lg">
                {featuredGame.description}
              </p>
            </div>

            <div className="shrink-0 text-left sm:text-right">
              <div className="text-xs text-[#857E73]">Personal best</div>
              <div className="font-mono-num text-xl font-medium text-[#EFE9DE] mt-1">
                {featuredBest.toLocaleString()}
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-[#EFE9DE]/10">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#857E73]">
              <span className="kbd-cap">Space</span>
              <span>or tap to jump</span>
              <span className="text-[#857E73]/50" aria-hidden="true">/</span>
              <span className="kbd-cap">S</span>
              <span>or swipe down to drop</span>
            </div>

            <button
              type="button"
              onClick={() => onSelectGame(featuredGame)}
              className="ui-control h-11 px-5 rounded-lg bg-[#9E2A2B] hover:bg-[#B23334] flex items-center justify-center gap-2 text-sm font-medium text-[#EFE9DE] cursor-pointer shrink-0"
            >
              <PlayIcon className="w-4 h-4" />
              <span>Play {featuredGame.title}</span>
            </button>
          </div>
        </section>

        {/* Upcoming Village Trails (Subordinate Compact List) */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium text-[#ABA396]">
              Upcoming trails
            </h2>
            <span className="font-mono-num text-xs text-[#857E73]">
              {upcomingGames.length} in development
            </span>
          </div>

          <div className="rounded-xl bg-[#1D1B18] border border-[#EFE9DE]/10 divide-y divide-[#EFE9DE]/10">
            {upcomingGames.map((game) => (
              <div
                key={game.id}
                className="flex items-center justify-between gap-4 px-4 py-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 shrink-0 flex items-center justify-center rounded-lg bg-[#272420] text-[#857E73]">
                    <LockIcon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#EFE9DE] truncate">
                      {game.title}
                    </div>
                    <div className="text-xs text-[#857E73] truncate">
                      {game.description}
                    </div>
                  </div>
                </div>

                {game.unlockKafals ? (
                  <div className="shrink-0 flex items-center gap-2 text-xs text-[#ABA396]">
                    <KafalIcon className="w-4 h-4" />
                    <span className="font-mono-num">
                      {game.unlockKafals.toLocaleString()}
                    </span>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
