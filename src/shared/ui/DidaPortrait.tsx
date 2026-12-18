import React, { useEffect, useRef } from 'react';
import {
  DIDA_GRID_HEIGHT,
  DIDA_GRID_WIDTH,
  type DidaAnimState,
  drawDida,
} from '../dida/sprite';
import { drawGridSprite, getGridSpriteAspect, runnerAssets } from '../runnerAssets';
import type { RunnerCharacter } from '../types';

interface DidaPortraitProps {
  state?: DidaAnimState;
  character?: RunnerCharacter;
  pixelSize?: number;
  className?: string;
}

export const DidaPortrait: React.FC<DidaPortraitProps> = ({
  state = 'idle',
  character = 'dida',
  pixelSize = 3,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    void runnerAssets.ensureLoaded();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const render = (timeMs: number) => {
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const sheet = runnerAssets.spritesDidaDadi;
      if (runnerAssets.didaDadiLoaded && sheet) {
        const row = character === 'dadi' ? 1 : 0;
        let col = 0;
        if (state === 'run' || state === 'sprint') {
          col = (Math.floor(timeMs / 110) % 3) + 1;
        } else if (state === 'jump') {
          col = 4;
        } else if (state === 'fall' || state === 'hurt' || state === 'stumble') {
          col = 5;
        }
        const aspect = getGridSpriteAspect(sheet, 2, 7, row, col);
        const drawH = canvas.height;
        const drawW = Math.min(canvas.width, Math.round(drawH * aspect));
        const dx = Math.round((canvas.width - drawW) / 2);
        drawGridSprite(ctx, sheet, 2, 7, row, col, dx, 0, drawW, drawH);
      } else {
        drawDida(ctx, {
          x: 0,
          y: 0,
          pixelSize,
          state,
          timeMs,
        });
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [state, character, pixelSize]);

  return (
    <canvas
      ref={canvasRef}
      width={DIDA_GRID_WIDTH * pixelSize}
      height={DIDA_GRID_HEIGHT * pixelSize}
      className={`pixelated shrink-0 ${className}`}
      aria-label={character === 'dadi' ? 'Garhwali Dadi mascot' : 'Garhwali Dida mascot'}
    />
  );
};
