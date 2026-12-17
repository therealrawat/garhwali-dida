import React from 'react';
import type { GameModule, SaveState } from '../types';
import { DidaPortrait } from './DidaPortrait';
import { KafalIcon, LockIcon, PlayIcon, TrophyIcon } from './PixelIcons';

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
  return (
    <div className="relative w-full h-full overflow-y-auto px-3 py-4 sm:px-6 sm:py-6 flex flex-col items-center">
      {/* Decorative Himalayan twilight backdrop */}
      <div
        className="pointer-events-none fixed inset-0 opacity-25"
        style={{
          background:
            'radial-gradient(circle at 50% 15%, #3a2359 0%, #140e1f 65%)',
        }}
      />

      <div className="relative z-10 w-full max-w-3xl flex flex-col gap-4 sm:gap-5 pb-6">
        {/* Hero Mascot Card */}
        <section className="aipan-frame relative bg-[#211635] p-4 sm:p-5 overflow-hidden">
          <div className="absolute top-0 right-0 w-24 h-24 opacity-10 aipan-dots pointer-events-none" />
          <div className="flex flex-col sm:flex-row items-center gap-4">
            <div className="relative flex items-center justify-center p-3 bg-[#150f24] border-2 border-[#F4B41A]">
              <DidaPortrait state="run" pixelSize={3} />
            </div>

            <div className="flex-1 text-center sm:text-left">
              <div className="inline-flex items-center gap-2 px-2 py-0.5 mb-2 bg-[#8C1C24] border border-[#fff6e5]/60 font-pixel text-[8px] sm:text-[9px] text-[#F4B41A]">
                UTTARAKHAND RETRO ARCADE
              </div>
              <h1 className="font-pixel text-base sm:text-xl text-[#fff6e5] leading-snug mb-1.5">
                GARHWALI DIDA
              </h1>
              <p className="font-retro text-xl sm:text-2xl text-[#e2d6f3] leading-tight">
                &ldquo;Chalo bhula! Pick a Pahadi trail &amp; fill Dida&rsquo;s kandi with wild Kafals.&rdquo;
              </p>
            </div>
          </div>
        </section>

        {/* Village Arcade Selection Grid */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="font-pixel text-[10px] sm:text-xs text-[#F4B41A] tracking-wide">
              SELECT VILLAGE TRAIL
            </h2>
            <span className="font-retro text-lg text-[#b8a9d1]">
              {games.filter((g) => g.status === 'playable').length} / {games.length} OPEN
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {games.map((game) => {
              const isPlayable = game.status === 'playable';
              const best = saveState.highScores[game.id] ?? 0;

              return (
                <article
                  key={game.id}
                  className={`relative flex flex-col justify-between p-4 border-2 transition-transform ${
                    isPlayable
                      ? 'bg-[#261a3d] border-[#fff6e5] shadow-[0_4px_0_#0d0814] hover:-translate-y-0.5'
                      : 'bg-[#1b132b]/85 border-[#493769] opacity-85'
                  }`}
                >
                  <div>
                    {/* Top row badge & score */}
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <span
                        className="px-2 py-0.5 font-pixel text-[8px] border border-[#fff6e5]/50 text-[#fff6e5]"
                        style={{ backgroundColor: game.accentColor }}
                      >
                        {game.badge}
                      </span>

                      {isPlayable ? (
                        <span className="inline-flex items-center gap-1 font-pixel text-[9px] text-[#F4B41A]">
                          <TrophyIcon className="w-3.5 h-3.5" />
                          {best}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-pixel text-[8px] text-[#9b8bb8]">
                          <LockIcon className="w-3 h-3" />
                          SOON
                        </span>
                      )}
                    </div>

                    <h3 className="font-pixel text-xs sm:text-sm text-[#fff6e5] mb-1">
                      {game.title}
                    </h3>
                    <p className="font-pixel text-[8px] text-[#ff8596] mb-2">
                      {game.garhwaliSubtitle}
                    </p>
                    <p className="font-retro text-lg sm:text-xl text-[#d8cbe8] leading-snug mb-3">
                      {game.description}
                    </p>
                  </div>

                  {isPlayable ? (
                    <button
                      type="button"
                      onClick={() => onSelectGame(game)}
                      className="pixel-btn w-full flex items-center justify-center gap-2 py-2.5 px-3 bg-[#4C8C4A] hover:bg-[#5aa357] font-pixel text-[10px] sm:text-xs text-[#fff6e5] cursor-pointer"
                    >
                      <PlayIcon className="w-3.5 h-3.5" />
                      PLAY TRAIL
                    </button>
                  ) : (
                    <div className="flex items-center justify-between px-3 py-2 bg-[#140e1f] border border-[#3b2957] font-pixel text-[8px] text-[#9b8bb8]">
                      <span>NEXT SEASON UPDATE</span>
                      {game.unlockKafals ? (
                        <span className="inline-flex items-center gap-1 text-[#F4B41A]">
                          <KafalIcon className="w-3 h-3" />
                          {game.unlockKafals}
                        </span>
                      ) : null}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>

        {/* Controls & Cultural Footer */}
        <footer className="text-center font-retro text-lg text-[#9b8bb8] pt-1">
          TAP / SPACE to Jump &bull; SWIPE DOWN / S to Fast-Drop &bull; Collect Wild Kafals!
        </footer>
      </div>
    </div>
  );
};
