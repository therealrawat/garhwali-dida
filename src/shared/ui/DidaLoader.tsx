import React from 'react';
import { DidaPortrait } from './DidaPortrait';

export const DidaLoader: React.FC = () => {
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#161513]"
      role="status"
      aria-live="polite"
      aria-label="Loading"
    >
      <DidaPortrait state="run" pixelSize={4} />
    </div>
  );
};
