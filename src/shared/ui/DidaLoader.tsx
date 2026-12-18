import React from 'react';
import { getSelectedCharacter } from '../storage';
import { DidaPortrait } from './DidaPortrait';

export const DidaLoader: React.FC = () => {
  const character = getSelectedCharacter();
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#161513]"
      role="status"
      aria-live="polite"
      aria-label="Loading"
    >
      <DidaPortrait state="run" character={character} pixelSize={4} />
    </div>
  );
};
