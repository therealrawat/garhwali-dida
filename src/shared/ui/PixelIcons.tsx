import React from 'react';

interface IconProps {
  className?: string;
}

export const KafalIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
    {/* Leaves */}
    <rect x="6" y="1" width="4" height="2" fill="#4C8C4A" />
    <rect x="4" y="2" width="3" height="2" fill="#72B043" />
    <rect x="9" y="2" width="3" height="2" fill="#2D5E40" />
    {/* Berry outline & body */}
    <rect x="4" y="4" width="8" height="2" fill="#160F1D" />
    <rect x="3" y="6" width="10" height="6" fill="#160F1D" />
    <rect x="4" y="12" width="8" height="2" fill="#160F1D" />
    <rect x="5" y="14" width="6" height="1" fill="#160F1D" />
    {/* Crimson flesh */}
    <rect x="5" y="5" width="6" height="8" fill="#E0243C" />
    <rect x="4" y="6" width="8" height="6" fill="#E0243C" />
    {/* Drupelet highlights */}
    <rect x="5" y="6" width="2" height="2" fill="#FF758F" />
    <rect x="8" y="7" width="1" height="1" fill="#FFCCD5" />
    <rect x="9" y="10" width="2" height="2" fill="#9E1B2B" />
    <rect x="5" y="11" width="2" height="1" fill="#9E1B2B" />
  </svg>
);

export const SpeakerOnIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <rect x="2" y="6" width="3" height="4" fill="currentColor" />
    <rect x="5" y="4" width="2" height="8" fill="currentColor" />
    <rect x="7" y="2" width="2" height="12" fill="currentColor" />
    <rect x="11" y="5" width="1" height="6" fill="currentColor" />
    <rect x="13" y="3" width="1" height="10" fill="currentColor" />
  </svg>
);

export const SpeakerOffIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <rect x="2" y="6" width="3" height="4" fill="currentColor" />
    <rect x="5" y="4" width="2" height="8" fill="currentColor" />
    <rect x="7" y="2" width="2" height="12" fill="currentColor" />
    <rect x="11" y="5" width="1" height="2" fill="#E0243C" />
    <rect x="13" y="5" width="1" height="2" fill="#E0243C" />
    <rect x="12" y="7" width="1" height="2" fill="#E0243C" />
    <rect x="11" y="9" width="1" height="2" fill="#E0243C" />
    <rect x="13" y="9" width="1" height="2" fill="#E0243C" />
  </svg>
);

export const PauseIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <rect x="3" y="2" width="4" height="12" fill="currentColor" />
    <rect x="9" y="2" width="4" height="12" fill="currentColor" />
  </svg>
);

export const PlayIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <rect x="4" y="2" width="2" height="12" fill="currentColor" />
    <rect x="6" y="3" width="2" height="10" fill="currentColor" />
    <rect x="8" y="4" width="2" height="8" fill="currentColor" />
    <rect x="10" y="6" width="2" height="4" fill="currentColor" />
  </svg>
);

export const HomeIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <rect x="7" y="1" width="2" height="2" fill="currentColor" />
    <rect x="5" y="3" width="6" height="2" fill="currentColor" />
    <rect x="3" y="5" width="10" height="2" fill="currentColor" />
    <rect x="2" y="7" width="12" height="2" fill="currentColor" />
    <rect x="3" y="9" width="4" height="5" fill="currentColor" />
    <rect x="9" y="9" width="4" height="5" fill="currentColor" />
    <rect x="7" y="9" width="2" height="2" fill="currentColor" />
  </svg>
);

export const TrophyIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <rect x="4" y="2" width="8" height="6" fill="#F4B41A" />
    <rect x="2" y="3" width="2" height="3" fill="#F4B41A" />
    <rect x="12" y="3" width="2" height="3" fill="#F4B41A" />
    <rect x="5" y="8" width="6" height="2" fill="#D89412" />
    <rect x="7" y="10" width="2" height="2" fill="#D89412" />
    <rect x="4" y="12" width="8" height="2" fill="#F4B41A" />
  </svg>
);

export const LockIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <rect x="5" y="2" width="6" height="2" fill="currentColor" />
    <rect x="4" y="4" width="2" height="3" fill="currentColor" />
    <rect x="10" y="4" width="2" height="3" fill="currentColor" />
    <rect x="3" y="7" width="10" height="7" fill="currentColor" />
    <rect x="7" y="9" width="2" height="3" fill="#160F1D" />
  </svg>
);
