import React, { useEffect, useState } from 'react';
import {
  getNetworkControls,
  getNetworkHudState,
  type NetworkHudOverlayState,
  subscribeNetworkHud,
} from './hudBridge';

const SPEECH_BORDER_COLOR: Record<
  NonNullable<NetworkHudOverlayState['speech']>['accent'],
  string
> = {
  green: '#4CC38A',
  amber: '#D9A438',
  red: '#E5484D',
  cream: '#EFE9DE',
};

const ChevronLeftIcon: React.FC = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.75}
    strokeLinecap="round"
    strokeLinejoin="round"
    className="w-4 h-4"
    aria-hidden="true"
  >
    <path d="M15 18l-6-6 6-6" />
  </svg>
);

const ChevronRightIcon: React.FC = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.75}
    strokeLinecap="round"
    strokeLinejoin="round"
    className="w-4 h-4"
    aria-hidden="true"
  >
    <path d="M9 18l6-6-6-6" />
  </svg>
);

const SignalMeter: React.FC<{ bars: 0 | 1 | 2 | 3 }> = ({ bars }) => (
  <div
    className="flex items-end gap-[2px] h-4"
    aria-label={`Signal ${bars} of 4 bars`}
  >
    {[0, 1, 2, 3].map((idx) => {
      const active = idx < bars;
      const color = active
        ? bars >= 2
          ? '#4CC38A'
          : '#D9A438'
        : 'rgba(239, 233, 222, 0.14)';
      return (
        <span
          key={idx}
          className="block w-1 rounded-[1px] transition-colors duration-150"
          style={{
            height: `${6 + idx * 3}px`,
            backgroundColor: color,
          }}
        />
      );
    })}
  </div>
);

export const NetworkHudOverlay: React.FC = () => {
  const [hud, setHud] = useState<NetworkHudOverlayState>(() => getNetworkHudState());

  useEffect(() => subscribeNetworkHud(setHud), []);

  const batColor =
    hud.batteryPct < 25
      ? '#E5484D'
      : hud.batteryPct < 50
        ? '#D9A438'
        : '#4CC38A';

  const activeHold = hud.armRaised && !hud.fumbled;

  const bindHold = (
    setter: (active: boolean) => void,
  ): React.HTMLAttributes<HTMLButtonElement> => ({
    onPointerDown: (e) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if capture unsupported
      }
      const ctrl = getNetworkControls();
      if (hud.phase === 'idle') ctrl?.start();
      setter(true);
    },
    onPointerUp: (e) => {
      e.stopPropagation();
      setter(false);
    },
    onPointerCancel: () => setter(false),
    onLostPointerCapture: () => setter(false),
    onContextMenu: (e) => e.preventDefault(),
  });

  const speech = hud.speech;
  const clampedSpeechX = speech ? Math.max(16, Math.min(84, speech.xPct)) : 50;
  const clampedSpeechY = speech ? Math.max(18, Math.min(62, speech.yPct)) : 32;

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between select-none">
      {/* Top HUD Bar — quiet warm stone chrome matching GameShell */}
      <header className="w-full shrink-0 bg-[#12110F]/92 border-b border-[#EFE9DE]/10 px-3 sm:px-4 py-2 flex items-center justify-between gap-3 sm:gap-4 text-[#EFE9DE]">
        {/* Game title */}
        <div className="shrink-0 flex items-baseline gap-2 pr-3 sm:pr-4 border-r border-[#EFE9DE]/10">
          <span className="font-display text-xs sm:text-sm font-medium text-[#EFE9DE] whitespace-nowrap">
            Net-Work
          </span>
          <span className="hidden sm:inline font-garhwali text-xs font-normal text-[#ABA396] whitespace-nowrap">
            नेटवर्क
          </span>
        </div>

        {/* Center telemetry group */}
        <div className="flex-1 min-w-0 flex items-center justify-center gap-3 sm:gap-6">
          {/* Signal */}
          <div className="shrink-0 flex items-center gap-2">
            <span className="hidden md:inline text-xs font-normal text-[#857E73] whitespace-nowrap">
              Signal
            </span>
            <SignalMeter bars={hud.signalBars} />
          </div>

          {/* Download goal bar */}
          <div className="flex-1 min-w-[72px] max-w-[168px] flex items-center gap-2">
            <span className="hidden sm:inline text-xs font-normal text-[#857E73] whitespace-nowrap">
              Download
            </span>
            <div className="relative flex-1 h-2 bg-[#272420] rounded-[4px] overflow-hidden border border-[#EFE9DE]/10">
              <div
                className="h-full transition-[transform] duration-150 ease-out origin-left"
                style={{
                  transform: `scaleX(${hud.downloadPct / 100})`,
                  backgroundColor: hud.downloadPct >= 100 ? '#4CC38A' : '#D9A438',
                }}
              />
            </div>
            <span className="font-mono-num text-xs font-medium text-[#EFE9DE] w-8 text-right whitespace-nowrap">
              {hud.downloadPct}%
            </span>
          </div>

          {/* Battery */}
          <div className="shrink-0 flex items-center gap-2">
            <span className="hidden md:inline text-xs font-normal text-[#857E73] whitespace-nowrap">
              Battery
            </span>
            <span className="flex items-center" aria-hidden="true">
              <span className="block w-6 h-3 p-[2px] bg-[#272420] border border-[#EFE9DE]/25 rounded-[3px]">
                <span
                  className="block h-full origin-left transition-[transform] duration-150 ease-out rounded-[1px]"
                  style={{
                    transform: `scaleX(${hud.batteryPct / 100})`,
                    backgroundColor: batColor,
                  }}
                />
              </span>
              <span className="block w-[2px] h-1.5 bg-[#EFE9DE]/25 rounded-r-[1px]" />
            </span>
            <span
              className="font-mono-num text-xs font-medium w-8 text-right whitespace-nowrap"
              style={{ color: hud.batteryPct < 25 ? '#E5484D' : '#ABA396' }}
            >
              {hud.batteryPct}%
            </span>
          </div>
        </div>

        {/* Stage meta */}
        <div className="shrink-0 hidden sm:flex items-baseline gap-2 pl-3 sm:pl-4 border-l border-[#EFE9DE]/10">
          <span className="text-xs font-normal text-[#857E73] whitespace-nowrap">
            Stage {hud.stage}
          </span>
          <span className="font-garhwali text-xs font-normal text-[#ABA396] whitespace-nowrap">
            छत
          </span>
        </div>
      </header>

      {/* Playfield overlay: flat 16-bit speech bubble + calm idle start card */}
      <div className="relative flex-1 min-h-0">
        {speech ? (
          <div
            className="pointer-events-none absolute"
            style={{
              left: `${clampedSpeechX}%`,
              top: `${clampedSpeechY}%`,
              transform: 'translate(-50%, -100%)',
            }}
          >
            <div
              className="relative px-3 py-1 bg-[#1D1B18] text-[#EFE9DE] font-garhwali text-xs font-medium whitespace-nowrap rounded-[4px]"
              style={{
                border: `2px solid ${SPEECH_BORDER_COLOR[speech.accent]}`,
                boxShadow: '2px 2px 0 #0D0B0A',
              }}
            >
              {speech.text}
              <span
                className="absolute left-1/2 -translate-x-1/2 -bottom-[6px] w-2 h-2 rotate-45 bg-[#1D1B18]"
                style={{
                  borderRight: `2px solid ${SPEECH_BORDER_COLOR[speech.accent]}`,
                  borderBottom: `2px solid ${SPEECH_BORDER_COLOR[speech.accent]}`,
                }}
                aria-hidden="true"
              />
            </div>
          </div>
        ) : null}

        {hud.phase === 'idle' ? (
          <div className="absolute inset-0 flex items-center justify-center p-4">
            <div className="pointer-events-auto w-full max-w-xs rounded-xl bg-[#1D1B18]/95 border border-[#EFE9DE]/12 p-5 sm:p-6 flex flex-col items-center gap-3 text-center">
              <div className="flex flex-col items-center gap-1">
                <h2 className="font-display text-lg font-medium text-[#EFE9DE]">
                  Net-Work
                </h2>
                <p className="font-garhwali text-xs text-[#857E73]">
                  सिग्नल खोजणु · Rooftop signal hunt
                </p>
              </div>
              <p className="text-xs sm:text-[13px] text-[#ABA396] leading-relaxed">
                Walk the kothi terrace, hold <kbd className="kbd-cap">Space</kbd> to reach for signal, hit 100% before the battery drains, and watch for crows.
              </p>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  getNetworkControls()?.start();
                }}
                className="ui-control mt-1 w-full h-10 px-4 rounded-lg bg-[#9E2A2B] hover:bg-[#B23334] text-sm font-medium text-[#EFE9DE] cursor-pointer"
              >
                Play
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {/* Bottom Controls Strip — quiet warm stone bar, zero duplicate Score */}
      <footer className="pointer-events-auto w-full shrink-0 bg-[#12110F]/92 border-t border-[#EFE9DE]/10 px-3 sm:px-4 py-2 flex items-center justify-between gap-3">
        {/* Directional controls */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            aria-label="Move left"
            className="ui-control w-9 h-8 rounded-lg bg-[#272420] hover:bg-[#312D28] border border-[#EFE9DE]/12 text-[#ABA396] hover:text-[#EFE9DE] flex items-center justify-center cursor-pointer touch-none"
            {...bindHold((active) => getNetworkControls()?.setMoveLeft(active))}
          >
            <ChevronLeftIcon />
          </button>
          <button
            type="button"
            aria-label="Move right"
            className="ui-control w-9 h-8 rounded-lg bg-[#272420] hover:bg-[#312D28] border border-[#EFE9DE]/12 text-[#ABA396] hover:text-[#EFE9DE] flex items-center justify-center cursor-pointer touch-none"
            {...bindHold((active) => getNetworkControls()?.setMoveRight(active))}
          >
            <ChevronRightIcon />
          </button>
        </div>

        {/* Quiet keycap legend */}
        <div className="hidden sm:flex items-center gap-3 text-xs text-[#857E73] truncate">
          <span className="flex items-center gap-1">
            <kbd className="kbd-cap">A</kbd>
            <kbd className="kbd-cap">D</kbd>
            <span className="ml-1">Move</span>
          </span>
          <span className="flex items-center gap-1">
            <kbd className="kbd-cap">Space</kbd>
            <span className="ml-1">Hold</span>
          </span>
        </div>

        {/* Primary hold action */}
        <button
          type="button"
          className={`ui-control shrink-0 h-8 px-4 rounded-lg text-xs sm:text-sm font-medium cursor-pointer touch-none border ${
            activeHold
              ? 'bg-[#213B2E] border-[#4CC38A]/60 text-[#EFE9DE]'
              : 'bg-[#272420] hover:bg-[#312D28] border-[#EFE9DE]/12 text-[#EFE9DE]'
          }`}
          {...bindHold((active) => getNetworkControls()?.setArmRaised(active))}
        >
          {activeHold ? 'Holding signal' : 'Reach for signal'}
        </button>
      </footer>
    </div>
  );
};
