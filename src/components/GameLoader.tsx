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
  network: {
    early: 'सिग्नल खोजणु...',
    mid: 'छत का कोणा मा जाओ...',
    late: 'कौवा बटी बचो...',
    ready: 'नेटवर्क मिल गया!',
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

interface DuskStar {
  top: string;
  left: string;
  size: number;
  color: string;
  delay: string;
  duration: string;
}

const DUSK_STARS: readonly DuskStar[] = [
  { top: '9%', left: '12%', size: 2, color: '#EFE9DE', delay: '0s', duration: '2.8s' },
  { top: '14%', left: '78%', size: 3, color: '#F4D078', delay: '0.7s', duration: '3.2s' },
  { top: '20%', left: '30%', size: 2, color: '#C9D8EC', delay: '1.1s', duration: '2.4s' },
  { top: '11%', left: '54%', size: 2, color: '#EFE9DE', delay: '1.6s', duration: '3.0s' },
  { top: '26%', left: '86%', size: 2, color: '#EFE9DE', delay: '0.3s', duration: '2.6s' },
  { top: '31%', left: '18%', size: 3, color: '#C9D8EC', delay: '1.9s', duration: '3.4s' },
  { top: '38%', left: '72%', size: 2, color: '#EFE9DE', delay: '0.9s', duration: '2.5s' },
  { top: '44%', left: '8%', size: 2, color: '#F4D078', delay: '1.4s', duration: '2.9s' },
  { top: '49%', left: '91%', size: 2, color: '#C9D8EC', delay: '0.5s', duration: '3.1s' },
  { top: '57%', left: '24%', size: 2, color: '#EFE9DE', delay: '1.2s', duration: '2.7s' },
  { top: '62%', left: '81%', size: 2, color: '#EFE9DE', delay: '0.2s', duration: '3.3s' },
  { top: '71%', left: '14%', size: 2, color: '#C9D8EC', delay: '1.7s', duration: '2.6s' },
];

function getStatusLabel(gameId: string | undefined, percent: number): string {
  const labels =
    (gameId && PROGRESS_LABELS_BY_GAME[gameId]) || DEFAULT_PROGRESS_LABELS;
  if (percent >= 100) return labels.ready;
  if (percent >= 71) return labels.late;
  if (percent >= 31) return labels.mid;
  return labels.early;
}

const SteppedGoldRibbon: React.FC = () => (
  <svg
    viewBox="0 0 64 5"
    shapeRendering="crispEdges"
    className="w-36 sm:w-48 h-auto block pixelated"
    aria-hidden="true"
  >
    {/* Outer stepped end pixels */}
    <rect x="0" y="2" width="2" height="1" fill="#D9A438" opacity="0.55" />
    <rect x="62" y="2" width="2" height="1" fill="#D9A438" opacity="0.55" />
    {/* Stepped diamond ticks */}
    <rect x="3" y="1" width="1" height="3" fill="#D9A438" />
    <rect x="60" y="1" width="1" height="3" fill="#D9A438" />
    {/* Main horizontal gold bar */}
    <rect x="5" y="2" width="54" height="1" fill="#D9A438" />
    {/* Stepped center highlight & shadow */}
    <rect x="14" y="1" width="36" height="1" fill="#D9A438" />
    <rect x="14" y="3" width="36" height="1" fill="#8C6219" />
    <rect x="29" y="1" width="6" height="1" fill="#FFE082" />
  </svg>
);

const PixelKandiBasket: React.FC<{ percent: number }> = ({ percent }) => (
  <svg
    viewBox="0 0 32 32"
    shapeRendering="crispEdges"
    className="w-full h-full block pixelated"
    aria-hidden="true"
  >
    {/* Basket back rim & dark interior cavity */}
    <rect x="5" y="12" width="22" height="3" fill="#160F1D" />
    <rect x="6" y="13" width="20" height="2" fill="#9A602A" />
    <rect x="6" y="14" width="20" height="2" fill="#3A2112" />

    {/* Dynamic Kafal berry mound (rises proportionally 0% -> 100%) */}
    {/* Tier 1: first berries peeking inside the rim (>= 1%) */}
    {percent >= 1 ? (
      <g>
        <rect x="7" y="12" width="5" height="4" fill="#160F1D" />
        <rect x="8" y="13" width="3" height="2" fill="#C91E32" />
        <rect x="8" y="13" width="1" height="1" fill="#FF758F" />

        <rect x="13" y="12" width="6" height="4" fill="#160F1D" />
        <rect x="14" y="13" width="4" height="2" fill="#E0243C" />
        <rect x="15" y="13" width="1" height="1" fill="#FF8FA3" />

        <rect x="20" y="12" width="5" height="4" fill="#160F1D" />
        <rect x="21" y="13" width="3" height="2" fill="#B81B2E" />
        <rect x="21" y="13" width="1" height="1" fill="#FF758F" />
      </g>
    ) : null}

    {/* Tier 2: full rim bed of plump berries (>= 20%) */}
    {percent >= 20 ? (
      <g>
        <rect x="6" y="11" width="20" height="4" fill="#160F1D" />
        <rect x="7" y="12" width="4" height="3" fill="#D92638" />
        <rect x="8" y="12" width="1" height="1" fill="#FF758F" />
        <rect x="11" y="12" width="5" height="3" fill="#B81B2E" />
        <rect x="12" y="12" width="1" height="1" fill="#FF758F" />
        <rect x="16" y="12" width="5" height="3" fill="#E0243C" />
        <rect x="17" y="12" width="1" height="1" fill="#FF8FA3" />
        <rect x="21" y="12" width="4" height="3" fill="#C91E32" />
        <rect x="22" y="12" width="1" height="1" fill="#FF758F" />
      </g>
    ) : null}

    {/* Tier 3: rounded mound climbing above rim (>= 40%) */}
    {percent >= 40 ? (
      <g>
        <rect x="8" y="9" width="16" height="4" fill="#160F1D" />
        <rect x="9" y="10" width="5" height="3" fill="#E0243C" />
        <rect x="10" y="10" width="1" height="1" fill="#FF8FA3" />
        <rect x="14" y="10" width="4" height="3" fill="#C91E32" />
        <rect x="15" y="10" width="1" height="1" fill="#FF758F" />
        <rect x="18" y="10" width="5" height="3" fill="#D92638" />
        <rect x="19" y="10" width="1" height="1" fill="#FF8FA3" />
        {/* Side berry shadows */}
        <rect x="12" y="11" width="1" height="1" fill="#9E1B2B" />
        <rect x="17" y="11" width="1" height="1" fill="#9E1B2B" />
      </g>
    ) : null}

    {/* Tier 4: lush stacked dome (>= 60%) */}
    {percent >= 60 ? (
      <g>
        <rect x="10" y="7" width="12" height="4" fill="#160F1D" />
        <rect x="11" y="8" width="4" height="3" fill="#C91E32" />
        <rect x="12" y="8" width="1" height="1" fill="#FF758F" />
        <rect x="15" y="8" width="4" height="3" fill="#E0243C" />
        <rect x="16" y="8" width="1" height="1" fill="#FF8FA3" />
        <rect x="19" y="8" width="2" height="3" fill="#B81B2E" />
        <rect x="18" y="9" width="1" height="1" fill="#9E1B2B" />
      </g>
    ) : null}

    {/* Tier 5: tall berry crown & green kafal leaves (>= 80%) */}
    {percent >= 80 ? (
      <g>
        {/* Left & right leaves */}
        <rect x="6" y="7" width="4" height="3" fill="#160F1D" />
        <rect x="7" y="8" width="3" height="1" fill="#72B043" />
        <rect x="8" y="9" width="2" height="1" fill="#4C8C4A" />

        <rect x="22" y="7" width="4" height="3" fill="#160F1D" />
        <rect x="22" y="8" width="3" height="1" fill="#72B043" />
        <rect x="22" y="9" width="2" height="1" fill="#2D5E40" />

        {/* Upper dome berries */}
        <rect x="12" y="5" width="8" height="4" fill="#160F1D" />
        <rect x="13" y="6" width="3" height="3" fill="#E0243C" />
        <rect x="14" y="6" width="1" height="1" fill="#FF8FA3" />
        <rect x="16" y="6" width="3" height="3" fill="#C91E32" />
        <rect x="17" y="6" width="1" height="1" fill="#FF758F" />
      </g>
    ) : null}

    {/* Tier 6: crowning berry peak & stem (>= 96%) */}
    {percent >= 96 ? (
      <g>
        <rect x="14" y="3" width="4" height="3" fill="#160F1D" />
        <rect x="15" y="4" width="2" height="2" fill="#E0243C" />
        <rect x="15" y="4" width="1" height="1" fill="#FF8FA3" />
        {/* Tiny green top sprig */}
        <rect x="15" y="2" width="2" height="1" fill="#4C8C4A" />
        <rect x="17" y="2" width="2" height="1" fill="#72B043" />
      </g>
    ) : null}

    {/* Woven strap side loops */}
    <rect x="3" y="18" width="2" height="4" fill="#160F1D" />
    <rect x="4" y="19" width="1" height="2" fill="#8C1C24" />
    <rect x="27" y="18" width="2" height="4" fill="#160F1D" />
    <rect x="27" y="19" width="1" height="2" fill="#8C1C24" />

    {/* Front thick woven bamboo rim */}
    <rect x="4" y="14" width="24" height="3" fill="#160F1D" />
    <rect x="5" y="15" width="22" height="1" fill="#E8B16F" />
    {/* Diagonal rim notch weave */}
    <rect x="7" y="15" width="1" height="1" fill="#9A602A" />
    <rect x="11" y="15" width="1" height="1" fill="#9A602A" />
    <rect x="15" y="15" width="1" height="1" fill="#9A602A" />
    <rect x="19" y="15" width="1" height="1" fill="#9A602A" />
    <rect x="23" y="15" width="1" height="1" fill="#9A602A" />

    {/* Basket body outline (conical Garhwali kandi taper) */}
    <rect x="5" y="17" width="22" height="3" fill="#160F1D" />
    <rect x="6" y="20" width="20" height="3" fill="#160F1D" />
    <rect x="7" y="23" width="18" height="3" fill="#160F1D" />
    <rect x="8" y="26" width="16" height="3" fill="#160F1D" />
    <rect x="9" y="29" width="14" height="1" fill="#160F1D" />

    {/* Upper bamboo weave rows */}
    <rect x="6" y="17" width="20" height="3" fill="#C68642" />
    <rect x="6" y="17" width="3" height="3" fill="#E8B16F" />
    <rect x="23" y="17" width="3" height="3" fill="#865222" />
    {/* Cross-hatch shadow */}
    <rect x="8" y="17" width="2" height="1" fill="#865222" />
    <rect x="12" y="17" width="2" height="1" fill="#865222" />
    <rect x="16" y="17" width="2" height="1" fill="#865222" />
    <rect x="20" y="17" width="2" height="1" fill="#865222" />
    <rect x="10" y="18" width="2" height="1" fill="#865222" />
    <rect x="14" y="18" width="2" height="1" fill="#865222" />
    <rect x="18" y="18" width="2" height="1" fill="#865222" />
    <rect x="22" y="18" width="2" height="1" fill="#5C3616" />
    <rect x="8" y="19" width="2" height="1" fill="#865222" />
    <rect x="12" y="19" width="2" height="1" fill="#865222" />
    <rect x="16" y="19" width="2" height="1" fill="#865222" />
    <rect x="20" y="19" width="2" height="1" fill="#865222" />

    {/* Horizontal strengthening rib */}
    <rect x="7" y="20" width="18" height="1" fill="#E8B16F" />
    <rect x="21" y="20" width="4" height="1" fill="#865222" />

    {/* Traditional crimson & saffron woven patti band */}
    <rect x="7" y="21" width="18" height="2" fill="#8C1C24" />
    <rect x="9" y="21" width="2" height="1" fill="#D9A438" />
    <rect x="13" y="21" width="2" height="1" fill="#D9A438" />
    <rect x="17" y="21" width="2" height="1" fill="#D9A438" />
    <rect x="21" y="21" width="2" height="1" fill="#D9A438" />
    <rect x="11" y="22" width="2" height="1" fill="#B5382A" />
    <rect x="15" y="22" width="2" height="1" fill="#B5382A" />
    <rect x="19" y="22" width="2" height="1" fill="#B5382A" />
    <rect x="22" y="21" width="3" height="2" fill="#5E1218" />

    {/* Lower bamboo weave rows */}
    <rect x="8" y="23" width="16" height="3" fill="#C68642" />
    <rect x="8" y="23" width="2" height="3" fill="#D89A54" />
    <rect x="21" y="23" width="3" height="3" fill="#865222" />
    <rect x="10" y="23" width="2" height="1" fill="#865222" />
    <rect x="14" y="23" width="2" height="1" fill="#865222" />
    <rect x="18" y="23" width="2" height="1" fill="#865222" />
    <rect x="12" y="24" width="2" height="1" fill="#865222" />
    <rect x="16" y="24" width="2" height="1" fill="#865222" />
    <rect x="20" y="24" width="2" height="1" fill="#5C3616" />
    <rect x="10" y="25" width="2" height="1" fill="#865222" />
    <rect x="14" y="25" width="2" height="1" fill="#865222" />
    <rect x="18" y="25" width="2" height="1" fill="#865222" />

    {/* Tapered bottom base */}
    <rect x="9" y="26" width="14" height="2" fill="#865222" />
    <rect x="9" y="26" width="3" height="2" fill="#B57536" />
    <rect x="18" y="26" width="5" height="2" fill="#5C3616" />
    <rect x="10" y="28" width="12" height="1" fill="#5C3616" />

    {/* Overflowing front-rim kafals at 96%+ */}
    {percent >= 96 ? (
      <g>
        <rect x="7" y="14" width="5" height="4" fill="#160F1D" />
        <rect x="8" y="15" width="3" height="2" fill="#E0243C" />
        <rect x="8" y="15" width="1" height="1" fill="#FF8FA3" />

        <rect x="20" y="14" width="5" height="4" fill="#160F1D" />
        <rect x="21" y="15" width="3" height="2" fill="#C91E32" />
        <rect x="21" y="15" width="1" height="1" fill="#FF758F" />
      </g>
    ) : null}
  </svg>
);

const PixelAuliKettle: React.FC<{ percent: number }> = ({ percent }) => {
  const fillRows =
    percent <= 0 ? 0 : Math.max(1, Math.min(7, Math.round((percent / 100) * 7)));

  return (
    <svg
      viewBox="0 0 32 32"
      shapeRendering="crispEdges"
      className="w-full h-full block pixelated"
      aria-hidden="true"
    >
      {/* Dynamic pixel steam puffs (grow with percent 0% -> 100%) */}
      {percent >= 1 ? (
        <g className="animate-kandi-steam">
          <rect x="5" y="11" width="2" height="2" fill="#EFE9DE" opacity="0.6" />
        </g>
      ) : null}
      {percent >= 30 ? (
        <g className="animate-kandi-steam" style={{ animationDelay: '0.25s' }}>
          <rect x="4" y="8" width="2" height="2" fill="#C9D8EC" opacity="0.65" />
          <rect x="16" y="7" width="2" height="2" fill="#EFE9DE" opacity="0.5" />
        </g>
      ) : null}
      {percent >= 60 ? (
        <g className="animate-kandi-steam" style={{ animationDelay: '0.5s' }}>
          <rect x="6" y="5" width="2" height="2" fill="#EFE9DE" opacity="0.7" />
          <rect x="14" y="4" width="2" height="2" fill="#C9D8EC" opacity="0.65" />
          <rect x="18" y="5" width="2" height="2" fill="#EFE9DE" opacity="0.55" />
        </g>
      ) : null}
      {percent >= 90 ? (
        <g className="animate-kandi-steam" style={{ animationDelay: '0.75s' }}>
          <rect x="5" y="2" width="3" height="2" fill="#EFE9DE" opacity="0.78" />
          <rect x="15" y="1" width="3" height="2" fill="#EFE9DE" opacity="0.82" />
          <rect x="19" y="2" width="2" height="2" fill="#C9D8EC" opacity="0.7" />
        </g>
      ) : null}

      {/* Arched handle */}
      <rect x="11" y="9" width="10" height="2" fill="#160F1D" />
      <rect x="10" y="11" width="2" height="5" fill="#160F1D" />
      <rect x="20" y="11" width="2" height="5" fill="#160F1D" />
      <rect x="12" y="10" width="8" height="1" fill="#8C6219" />
      <rect x="11" y="11" width="1" height="4" fill="#D9A438" />
      <rect x="20" y="11" width="1" height="4" fill="#8C6219" />

      {/* Spout on left */}
      <rect x="4" y="14" width="3" height="3" fill="#160F1D" />
      <rect x="5" y="16" width="3" height="4" fill="#160F1D" />
      <rect x="6" y="19" width="4" height="5" fill="#160F1D" />
      <rect x="5" y="15" width="1" height="2" fill="#D9A438" />
      <rect x="6" y="17" width="1" height="3" fill="#D4844A" />
      <rect x="7" y="20" width="2" height="3" fill="#B86B35" />

      {/* Lid & brass knob */}
      <rect x="14" y="12" width="4" height="2" fill="#160F1D" />
      <rect x="15" y="13" width="2" height="1" fill="#D9A438" />
      <rect x="11" y="14" width="10" height="2" fill="#160F1D" />
      <rect x="12" y="15" width="8" height="1" fill="#D9A438" />
      <rect x="13" y="15" width="2" height="1" fill="#FFE082" />

      {/* Kettle body outline */}
      <rect x="9" y="16" width="14" height="2" fill="#160F1D" />
      <rect x="8" y="18" width="16" height="8" fill="#160F1D" />
      <rect x="9" y="26" width="14" height="3" fill="#160F1D" />

      {/* Brass & copper kettle body */}
      <rect x="10" y="16" width="12" height="2" fill="#B86B35" />
      <rect x="10" y="16" width="3" height="2" fill="#D4844A" />
      <rect x="9" y="18" width="14" height="8" fill="#B86B35" />
      <rect x="9" y="18" width="3" height="8" fill="#D4844A" />
      <rect x="20" y="18" width="3" height="8" fill="#8C4E22" />
      <rect x="10" y="26" width="12" height="2" fill="#5C3114" />
      <rect x="10" y="26" width="4" height="1" fill="#8C4E22" />

      {/* Decorative brass belly band */}
      <rect x="9" y="17" width="14" height="1" fill="#D9A438" />
      <rect x="20" y="17" width="3" height="1" fill="#8C6219" />

      {/* Chai fill sight-window */}
      <rect x="13" y="18" width="6" height="8" fill="#3A2112" />
      <rect x="14" y="19" width="4" height="6" fill="#211612" />
      {fillRows > 0 ? (
        <g>
          <rect
            x="14"
            y={25 - fillRows}
            width="4"
            height={fillRows}
            fill="#D9A438"
          />
          <rect
            x="14"
            y={25 - fillRows}
            width="3"
            height="1"
            fill="#FFE082"
          />
        </g>
      ) : null}
    </svg>
  );
};

const PixelDashDivider: React.FC<{ flip?: boolean }> = ({ flip = false }) => (
  <span
    className={`inline-flex items-center gap-1.5 shrink-0 ${
      flip ? 'flex-row-reverse' : ''
    }`}
    aria-hidden="true"
  >
    <span className="w-[3px] h-[3px] bg-[#D9A438]/60" />
    <span className="w-2 h-[2px] bg-[#EFE9DE]/25" />
    <span className="w-[2px] h-[2px] bg-[#EFE9DE]/35" />
    <span className="w-1.5 h-[2px] bg-[#EFE9DE]/20" />
  </span>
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
  const [hopKey, setHopKey] = useState(0);
  const [burstDots, setBurstDots] = useState<BurstDot[]>([]);

  const handleBasketTap = () => {
    sfx.click();
    setHopKey((k) => k + 1);

    const palette = isAuli
      ? ['#EFE9DE', '#C9D8EC', '#D9A438', '#FFE082']
      : ['#E0243C', '#FF758F', '#D9A438', '#72B043'];
    const baseId = Date.now() + Math.random();
    const angles = [-2.5, -1.8, -1.1, -0.4, 0.25];
    setBurstDots(
      angles.map((angle, i) => {
        const dist = 28 + (i % 2) * 14;
        return {
          id: baseId + i,
          tx: Math.round(Math.cos(angle) * dist),
          ty: Math.round(Math.sin(angle) * dist - 14),
          color: palette[i % palette.length],
        };
      }),
    );
  };

  const handleNextTip = () => {
    sfx.click();
    setTipIndex((idx) => (idx + 1) % GARHWALI_TIPS.length);
  };

  const statusText = getStatusLabel(gameId, percent);

  return (
    <div
      className={`kandi-dither-sky relative w-full h-full flex flex-col items-center justify-between overflow-hidden px-6 pt-12 pb-8 sm:pt-16 sm:pb-10 transition-opacity duration-150 ease-out ${
        isFinishing ? 'opacity-0 delay-100 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Subtle 16-bit pixel-dithered mid-sky band */}
      <div
        className="kandi-dither-band pointer-events-none absolute inset-0"
        aria-hidden="true"
      />

      {/* Tiny scattered 16-bit twinkle stars */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        {DUSK_STARS.map((star, idx) => (
          <span
            key={idx}
            className="animate-kandi-twinkle absolute block"
            style={{
              top: star.top,
              left: star.left,
              width: `${star.size}px`,
              height: `${star.size}px`,
              backgroundColor: star.color,
              animationDelay: star.delay,
              animationDuration: star.duration,
            }}
          />
        ))}
      </div>

      {/* Top: Bold retro 16-bit title + stepped saffron gold ribbon */}
      <header className="relative z-10 flex flex-col items-center gap-3 text-center">
        <h2 className="font-pixel pixel-text-shadow text-lg sm:text-2xl leading-snug tracking-wide text-[#EFE9DE] uppercase">
          {title}
        </h2>
        <SteppedGoldRibbon />
      </header>

      {/* Center: Tactile 16-bit Kandi basket (or Auli kettle) + Garhwali status line */}
      <div className="relative z-10 flex flex-col items-center justify-center gap-6 my-auto">
        <div className="relative flex flex-col items-center justify-center">
          {/* Burst pixel flecks on tap */}
          {burstDots.map((dot) => (
            <span
              key={dot.id}
              className="pointer-events-none absolute top-1/3 w-1.5 h-1.5 animate-loader-confetti"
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
            onClick={handleBasketTap}
            aria-label={isAuli ? 'Tap boiling chai kettle' : 'Tap kandi basket'}
            className="relative w-[132px] h-[132px] bg-transparent border-0 p-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#D9A438] focus-visible:outline-offset-4"
          >
            <span
              key={hopKey}
              className={`block w-full h-full ${hopKey > 0 ? 'animate-kandi-hop' : ''}`}
            >
              <span className="animate-kandi-idle block w-full h-full">
                {isAuli ? (
                  <PixelAuliKettle percent={percent} />
                ) : (
                  <PixelKandiBasket percent={percent} />
                )}
              </span>
            </span>
          </button>

          {/* Grounded pixel shadow */}
          <span
            className="animate-kandi-shadow-idle pointer-events-none -mt-1 block w-20 h-1.5 bg-[#0D1017]"
            aria-hidden="true"
          />
        </div>

        {/* Single clean status row in warm off-white Devanagari */}
        <p
          className="font-garhwali pixel-text-shadow-sm text-sm sm:text-base text-[#EFE9DE] tracking-wide text-center"
          role="status"
          aria-live="polite"
          aria-label={`Loading ${title} ${percent}%`}
        >
          <span>{statusText}</span>{' '}
          <span className="text-[#D9A438]">{percent}%</span>
        </p>
      </div>

      {/* Bottom Footer: Classic console tip framed by pixel dash-dots */}
      <footer className="relative z-10 w-full max-w-md flex flex-col items-center gap-2 text-center">
        <div className="flex items-center justify-center gap-2.5">
          <PixelDashDivider />
          <p className="font-garhwali pixel-text-shadow-sm text-xs sm:text-sm leading-relaxed text-[#CFC6B7]">
            {GARHWALI_TIPS[tipIndex]}
          </p>
          <PixelDashDivider flip />
        </div>

        <button
          type="button"
          onClick={handleNextTip}
          className="font-garhwali text-[11px] sm:text-xs text-[#ABA396] hover:text-[#D9A438] active:translate-y-px bg-transparent border-0 p-1 cursor-pointer transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-[#D9A438] focus-visible:outline-offset-2"
        >
          [ अगला विचार ]
        </button>
      </footer>
    </div>
  );
};
