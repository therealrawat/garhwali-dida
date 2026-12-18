import React, { useState } from 'react';
import { sfx } from '../shared/audio';

interface GameLoaderProps {
  gameId?: string;
  title: string;
  loaded: number;
  total: number;
  isFinishing?: boolean;
}

interface BurstDot {
  id: number;
  tx: number;
  ty: number;
  color: string;
}

interface ProgressLabels {
  early: string;
  mid: string;
  late: string;
  ready: string;
}

const PROGRESS_LABELS_BY_GAME: Record<string, ProgressLabels> = {
  'kafal-runner': {
    early: 'कंडी बांध्यणु...',
    mid: 'बाटा साफ करणु...',
    late: 'ताजा काफल टिपणु...',
    ready: 'हिंडा रे!',
  },
  'bhag-dida': {
    early: 'घाम बुजण वाळू च...',
    mid: 'रीछ दगड़ नि आई जावो...',
    late: 'चप्पल कस के बांधा...',
    ready: 'भाग दीदा!',
  },
  'auli-downhill': {
    early: 'रोपवे बटी उतरणु...',
    mid: 'ह्यूं जमीणु च, जरा रुका...',
    late: 'ताती चा उबळणी च...',
    ready: 'फिसला रे!',
  },
  palayan: {
    early: 'घाम ढलणु च...',
    mid: 'सुअर त नी आई गया...',
    late: 'लालटेन बालणु...',
    ready: 'घर संभाळा!',
  },
};

const DEFAULT_PROGRESS_LABELS: ProgressLabels = {
  early: 'कंडी बांध्यणु...',
  mid: 'बाटा साफ करणु...',
  late: 'ताती चा उबळणी च...',
  ready: 'तैयार च!',
};

const GARHWALI_TIPS: readonly string[] = [
  'ताती चा पील्या अर सीधा दगड़ा रे!',
  'ध्यान रै, सांझ हूण पर रीछ जग जांदो!',
  'उबड़-खाबड़ बाटा पर झट खैंचि दे!',
  'औली का ह्यूं मा काफल भी मिलदा, छोड्या ना!',
];

function getStatusLabel(gameId: string | undefined, percent: number): string {
  const labels =
    (gameId && PROGRESS_LABELS_BY_GAME[gameId]) || DEFAULT_PROGRESS_LABELS;
  if (percent >= 100) return labels.ready;
  if (percent >= 71) return labels.late;
  if (percent >= 31) return labels.mid;
  return labels.early;
}

const PixelKafalCluster: React.FC = () => (
  <svg
    viewBox="0 0 24 24"
    shapeRendering="crispEdges"
    className="w-12 h-12"
    aria-hidden="true"
  >
    {/* Leaves & stem */}
    <rect x="10" y="2" width="4" height="2" fill="#4C8C4A" />
    <rect x="7" y="3" width="4" height="3" fill="#72B043" />
    <rect x="13" y="3" width="4" height="3" fill="#2D5E40" />
    {/* Left berry */}
    <rect x="3" y="9" width="8" height="8" fill="#160F1D" />
    <rect x="4" y="10" width="6" height="6" fill="#D92638" />
    <rect x="5" y="11" width="2" height="2" fill="#FF758F" />
    {/* Right berry */}
    <rect x="13" y="9" width="8" height="8" fill="#160F1D" />
    <rect x="14" y="10" width="6" height="6" fill="#D92638" />
    <rect x="15" y="11" width="2" height="2" fill="#FF758F" />
    {/* Center front plump kafal */}
    <rect x="7" y="6" width="10" height="11" fill="#160F1D" />
    <rect x="6" y="8" width="12" height="7" fill="#160F1D" />
    <rect x="8" y="7" width="8" height="9" fill="#E0243C" />
    <rect x="7" y="9" width="10" height="5" fill="#E0243C" />
    <rect x="9" y="8" width="2" height="2" fill="#FF8FA3" />
    <rect x="13" y="13" width="2" height="2" fill="#9E1B2B" />
    {/* Bottom berry */}
    <rect x="8" y="14" width="8" height="7" fill="#160F1D" />
    <rect x="9" y="15" width="6" height="5" fill="#C91E32" />
    <rect x="10" y="16" width="2" height="2" fill="#FF758F" />
  </svg>
);

const PixelChaiGlass: React.FC = () => (
  <svg
    viewBox="0 0 24 24"
    shapeRendering="crispEdges"
    className="w-12 h-12"
    aria-hidden="true"
  >
    {/* Rising pixel steam */}
    <rect x="8" y="2" width="2" height="2" fill="#F4EFE6" opacity="0.7" />
    <rect x="13" y="1" width="2" height="2" fill="#F4EFE6" opacity="0.55" />
    <rect x="10" y="4" width="2" height="2" fill="#F4EFE6" opacity="0.85" />
    {/* Cup outline */}
    <rect x="6" y="7" width="12" height="2" fill="#160F1D" />
    <rect x="7" y="9" width="10" height="11" fill="#160F1D" />
    <rect x="8" y="20" width="8" height="2" fill="#160F1D" />
    {/* Chai tea surface */}
    <rect x="7" y="8" width="10" height="3" fill="#D9A438" />
    <rect x="9" y="9" width="4" height="1" fill="#FFE082" />
    {/* Clay kulhad / ribbed cutting glass */}
    <rect x="8" y="11" width="8" height="9" fill="#B86B35" />
    <rect x="9" y="12" width="2" height="7" fill="#D4844A" />
    <rect x="14" y="12" width="2" height="7" fill="#8C4E22" />
    <rect x="8" y="19" width="8" height="1" fill="#6E3B18" />
  </svg>
);

const TrailRiderIcon: React.FC<{ isAuli: boolean }> = ({ isAuli }) =>
  isAuli ? (
    <svg
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className="w-4 h-4 block"
      aria-hidden="true"
    >
      {/* Tiny pixel skier silhouette */}
      <rect x="6" y="1" width="5" height="2" fill="#B5382A" />
      <rect x="6" y="3" width="4" height="3" fill="#F3C69F" />
      <rect x="5" y="6" width="5" height="4" fill="#324B7A" />
      <rect x="4" y="10" width="3" height="3" fill="#272420" />
      <rect x="8" y="10" width="3" height="3" fill="#272420" />
      <rect x="2" y="13" width="12" height="2" fill="#D9A438" />
    </svg>
  ) : (
    <svg
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className="w-4 h-4 block"
      aria-hidden="true"
    >
      {/* Tiny pixel Dida runner */}
      <rect x="5" y="1" width="6" height="2" fill="#B5382A" />
      <rect x="5" y="3" width="6" height="1" fill="#D9A438" />
      <rect x="5" y="4" width="5" height="3" fill="#F3C69F" />
      <rect x="4" y="4" width="2" height="3" fill="#EFE9DE" />
      <rect x="5" y="7" width="5" height="4" fill="#2D4A3E" />
      <rect x="3" y="11" width="3" height="3" fill="#EFE9DE" />
      <rect x="9" y="11" width="3" height="3" fill="#EFE9DE" />
    </svg>
  );

export const GameLoader: React.FC<GameLoaderProps> = ({
  gameId,
  title,
  loaded,
  total,
  isFinishing = false,
}) => {
  const isAuli = gameId === 'auli-downhill';
  const safeTotal = Math.max(1, total);
  const clampedLoaded = Math.min(safeTotal, Math.max(0, loaded));
  const rawPercent = Math.round((clampedLoaded / safeTotal) * 100);
  const percent = isFinishing ? 100 : Math.min(99, rawPercent);

  const [tipIndex, setTipIndex] = useState<number>(() =>
    Math.floor(Math.random() * GARHWALI_TIPS.length),
  );
  const [pickedCount, setPickedCount] = useState(0);
  const [bounceKey, setBounceKey] = useState(0);
  const [burstDots, setBurstDots] = useState<BurstDot[]>([]);

  const handleFidgetTap = () => {
    sfx.click();
    setPickedCount((c) => c + 1);
    setBounceKey((k) => k + 1);

    const palette = isAuli
      ? ['#4DA6FF', '#D9A438', '#EFE9DE', '#8CC8FF']
      : ['#E0243C', '#D9A438', '#72B043', '#EFE9DE'];
    const baseId = Date.now() + Math.random();
    const angles = [-2.5, -1.7, -0.9, -0.2, 0.5];
    const dots: BurstDot[] = angles.map((angle, i) => {
      const dist = 16 + (i % 2) * 8;
      return {
        id: baseId + i,
        tx: Math.round(Math.cos(angle) * dist),
        ty: Math.round(Math.sin(angle) * dist - 8),
        color: palette[i % palette.length],
      };
    });
    setBurstDots(dots);
  };

  const handleNextTip = () => {
    sfx.click();
    setTipIndex((idx) => (idx + 1) % GARHWALI_TIPS.length);
  };

  const statusText = getStatusLabel(gameId, percent);
  const counterLabel = isAuli ? `ताती चा: ${pickedCount}` : `काफल: ${pickedCount}`;

  return (
    <div
      className={`w-full h-full flex items-center justify-center p-4 bg-[#161513] transition-opacity duration-150 ease-out ${
        isFinishing ? 'opacity-0 delay-100 pointer-events-none' : 'opacity-100'
      }`}
      style={{ fontFamily: 'system-ui, -apple-system, sans-serif' }}
    >
      <div className="w-full max-w-sm rounded-xl bg-[#1D1B18] border border-[#EFE9DE]/12 p-5 sm:p-6 flex flex-col gap-5">
        {/* Title & numeric asset ratio */}
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-base font-medium text-[#EFE9DE] truncate">
            {title}
          </h2>
          <span
            className="text-xs text-[#ABA396] shrink-0"
            style={{
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {isFinishing ? `${safeTotal}/${safeTotal}` : `${clampedLoaded}/${safeTotal}`}
          </span>
        </div>

        {/* Interactive Tap-to-Pick Kafal / Chai Fidget Toy */}
        <div className="flex flex-col items-center justify-center gap-2 py-2">
          <div className="relative flex items-center justify-center">
            {burstDots.map((dot) => (
              <span
                key={dot.id}
                className="pointer-events-none absolute w-1 h-1 animate-loader-confetti"
                style={
                  {
                    backgroundColor: dot.color,
                    '--tx': `${dot.tx}px`,
                    '--ty': `${dot.ty}px`,
                  } as React.CSSProperties
                }
                aria-hidden="true"
              />
            ))}

            <button
              type="button"
              onClick={handleFidgetTap}
              aria-label={isAuli ? 'Tap chai glass' : 'Tap to pick kafal berry'}
              className="ui-control relative w-16 h-16 rounded-lg bg-[#161513] hover:bg-[#22201C] border border-[#EFE9DE]/12 flex items-center justify-center cursor-pointer"
            >
              <span
                key={bounceKey}
                className={bounceKey > 0 ? 'animate-loader-squash block' : 'block'}
              >
                {isAuli ? <PixelChaiGlass /> : <PixelKafalCluster />}
              </span>
            </button>
          </div>

          <div
            className="text-xs text-[#ABA396]"
            style={{
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {counterLabel}
          </div>
        </div>

        {/* 16-bit Mountain Trail Progress Bar with Rider */}
        <div className="flex flex-col gap-2">
          <div className="relative pt-4">
            {/* Leading-edge pixel rider */}
            <div
              className="pointer-events-none absolute top-0 left-0 right-4 h-4 transition-transform duration-150 ease-out"
              style={{ transform: `translateX(${percent}%)` }}
              aria-hidden="true"
            >
              <TrailRiderIcon isAuli={isAuli} />
            </div>

            <div className="w-full h-3 rounded bg-[#2B303A] border border-[#EFE9DE]/12 overflow-hidden">
              <div
                className="w-full h-full origin-left transition-transform duration-150 ease-out"
                style={{
                  transform: `scaleX(${percent / 100})`,
                  background: isAuli
                    ? '#4DA6FF'
                    : 'linear-gradient(90deg, #D9A438 0%, #B5382A 100%)',
                }}
              />
            </div>
          </div>

          <div
            className="flex items-center justify-between text-xs"
            role="status"
            aria-live="polite"
            aria-label={`Loading ${title}`}
          >
            <span className="text-[#ABA396]">{statusText}</span>
            <span
              className="text-[#EFE9DE]"
              style={{
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {percent}%
            </span>
          </div>
        </div>

        {/* Tappable Rotating Tips / Pahadi Trivia Card */}
        <button
          type="button"
          onClick={handleNextTip}
          className="ui-control w-full text-left rounded-lg bg-[#161513] hover:bg-[#22201C] border border-[#EFE9DE]/10 p-3 flex flex-col gap-1 cursor-pointer"
        >
          <p className="text-sm leading-5 text-[#EFE9DE]">
            {GARHWALI_TIPS[tipIndex]}
          </p>
          <span className="text-xs text-[#857E73]">
            Tap for another tip
          </span>
        </button>
      </div>
    </div>
  );
};
