import React, { useEffect, useRef } from 'react';
import {
  DIDA_GRID_HEIGHT,
  DIDA_GRID_WIDTH,
  type DidaAnimState,
  drawDida,
} from '../dida/sprite';

interface DidaPortraitProps {
  state?: DidaAnimState;
  pixelSize?: number;
  className?: string;
}

export const DidaPortrait: React.FC<DidaPortraitProps> = ({
  state = 'idle',
  pixelSize = 3,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const render = (timeMs: number) => {
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      drawDida(ctx, {
        x: 0,
        y: 0,
        pixelSize,
        state,
        timeMs,
      });
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [state, pixelSize]);

  return (
    <canvas
      ref={canvasRef}
      width={DIDA_GRID_WIDTH * pixelSize}
      height={DIDA_GRID_HEIGHT * pixelSize}
      className={`pixelated shrink-0 ${className}`}
      aria-label="Garhwali Dida mascot"
    />
  );
};
