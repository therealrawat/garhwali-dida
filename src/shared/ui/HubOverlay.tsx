import React from 'react';
import type { GameCatalogEntry, RunnerCharacter, SaveState } from '../types';
import { DidaPortrait } from './DidaPortrait';
import { KafalIcon, LockIcon, PlayIcon } from './PixelIcons';

interface HubOverlayProps {
  games: GameCatalogEntry[];
  saveState: SaveState;
  onSelectGame: (game: GameCatalogEntry) => void;
  onUnlockGame: (game: GameCatalogEntry) => void;
  onSelectCharacter?: (character: RunnerCharacter) => void;
}

export const HubOverlay: React.FC<HubOverlayProps> = ({
  games,
  saveState,
  onSelectGame,
  onUnlockGame,
  onSelectCharacter,
}) => {
  const playableGames = games.filter((g) => g.status === 'playable');
  const upcomingGames = games.filter((g) => g.status === 'coming-soon');
  const featuredGame =
    playableGames.find(
      (g) =>
        g.id === saveState.lastPlayedGameId &&
        ((g.unlockKafals ?? 0) === 0 || saveState.unlockedGames.includes(g.id)),
    ) ?? playableGames[0];

  return (
    <div className="w-full h-full overflow-y-auto px-4 py-6 sm:px-6 sm:py-8 flex flex-col items-center">
      <div className="w-full max-w-2xl flex flex-col gap-6 pb-8">
          {/* Product Header with Live Pixel Mascot & Character Toggle */}
          <section className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <DidaPortrait state="run" pixelSize={3} />

                <div className="min-w-0">
                  <h1 className="text-xl sm:text-2xl font-medium tracking-tight text-[#EFE9DE]">
                    Garhwali Dida
                  </h1>
                  <p className="text-sm sm:text-base text-[#ABA396] mt-1">
                    Six 16-bit Pahadi arcade trails starring Dida
                  </p>
                </div>
              </div>

              {onSelectCharacter ? (
                <div
                  className="inline-flex items-center rounded-lg bg-[#1D1B18] border border-[#EFE9DE]/12 p-1 shrink-0"
                  role="group"
                  aria-label="Runner character"
                >
                  {(['dida', 'dadi'] as const).map((char) => {
                    const active = (saveState.selectedCharacter ?? 'dida') === char;
                    return (
                      <button
                        key={char}
                        type="button"
                        onClick={() => onSelectCharacter(char)}
                        className={`ui-control h-8 px-3 rounded-md text-xs font-medium capitalize cursor-pointer ${active
                            ? 'bg-[#EFE9DE] text-[#161513]'
                            : 'text-[#ABA396] hover:text-[#EFE9DE]'
                          }`}
                      >
                        {char}
                      </button>
                    );
                  })}
                </div>
              ) : null}
          </section>

          {/* Active Playable Trails */}
          <section className="flex flex-col gap-4">
            {playableGames.map((game) => {
              const unlockCost = game.unlockKafals ?? 0;
              const isUnlocked =
                unlockCost === 0 || saveState.unlockedGames.includes(game.id);
              const canAfford = saveState.totalKafals >= unlockCost;
              const best = saveState.highScores[game.id] ?? 0;
              const bestWave = saveState.bestWaves?.[game.id] ?? 0;
              const isFeatured = game.id === featuredGame?.id && isUnlocked;
              const isKhetBacha = game.id === 'khet-bacha';

              return (
                <article
                  key={game.id}
                  className={`${isFeatured
                      ? 'aipan-stage'
                      : 'border border-[#EFE9DE]/12'
                    } rounded-xl bg-[#1D1B18] p-4 sm:p-5 flex flex-col gap-4`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-xs text-[#ABA396] mb-2">
                        <span
                          className={`w-2 h-2 rounded-full ${isKhetBacha
                              ? 'bg-[#4A7C59]'
                              : isUnlocked
                                ? 'bg-[#4CC38A]'
                                : 'bg-[#857E73]'
                            }`}
                          aria-hidden="true"
                        />
                        <span>{game.garhwaliSubtitle}</span>
                      </div>
                      <h2 className="text-lg sm:text-xl font-medium text-[#EFE9DE]">
                        {game.title}
                      </h2>
                      <p className="text-sm text-[#ABA396] mt-2 leading-relaxed max-w-lg">
                        {game.description}
                      </p>
                    </div>

                    {isUnlocked ? (
                      <div className="shrink-0 text-left sm:text-right">
                        <div className="text-xs text-[#857E73]">Personal best</div>
                        <div className="font-mono-num text-xl font-medium text-[#EFE9DE] mt-1">
                          {best.toLocaleString()}
                        </div>
                        {bestWave > 0 ? (
                          <div className="font-mono-num text-xs text-[#857E73] mt-0.5">
                            Best wave {bestWave}
                          </div>
                        ) : null}
                      </div>
                    ) : (
                      <div className="shrink-0 text-left sm:text-right">
                        <div className="text-xs text-[#857E73]">Unlock cost</div>
                        <div className="font-mono-num text-base font-medium text-[#EFE9DE] flex items-center gap-2 mt-1">
                          <KafalIcon className="w-4 h-4" />
                          <span>{unlockCost.toLocaleString()}</span>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-[#EFE9DE]/10">
                    <span className="text-xs text-[#857E73]">
                      {game.controlsHint}
                    </span>

                    {isUnlocked ? (
                      <button
                        type="button"
                        onClick={() => onSelectGame(game)}
                        className={`ui-control h-11 px-5 rounded-lg flex items-center justify-center gap-2 text-sm font-medium text-[#EFE9DE] cursor-pointer shrink-0 ${isFeatured
                            ? 'bg-[#9E2A2B] hover:bg-[#B23334]'
                            : 'bg-[#272420] hover:bg-[#312D28] border border-[#EFE9DE]/12'
                          }`}
                      >
                        <PlayIcon className="w-4 h-4" />
                        <span>Play {game.title}</span>
                      </button>
                    ) : canAfford ? (
                      <button
                        type="button"
                        onClick={() => onUnlockGame(game)}
                        className="ui-control h-11 px-5 rounded-lg bg-[#EFE9DE] hover:bg-[#DED7CA] flex items-center justify-center gap-2 text-sm font-medium text-[#161513] cursor-pointer shrink-0"
                      >
                        <KafalIcon className="w-4 h-4" />
                        <span>Unlock for {unlockCost.toLocaleString()} kafals</span>
                      </button>
                    ) : (
                      <div className="h-11 px-4 rounded-lg bg-[#272420] border border-[#EFE9DE]/10 flex items-center justify-center gap-2 text-xs font-mono-num text-[#ABA396] shrink-0">
                        <LockIcon className="w-4 h-4 text-[#857E73]" />
                        <span>
                          {saveState.totalKafals.toLocaleString()} / {unlockCost.toLocaleString()} kafals
                        </span>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </section>

          {/* Upcoming Village Trails (Subordinate Compact List) */}
          {upcomingGames.length > 0 ? (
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
          ) : null}

          <footer className="pt-2 text-center text-xs text-[#857E73]">
            Built by Priyanshu Rawat ·{' '}
            <a
              href="https://instagram.com/lowwhiskey"
              target="_blank"
              rel="noopener noreferrer"
              className="ui-control inline-block rounded text-[#ABA396] hover:text-[#EFE9DE] underline underline-offset-4 decoration-[#EFE9DE]/20 hover:decoration-[#9E2A2B]"
            >
              @lowwhiskey
            </a>
          </footer>
      </div>
    </div>
  );
};
