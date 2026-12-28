import { useEffect, useRef } from 'react';

import type { Sized, WithOptionalClassName } from '@/kernel/shared/typings';

import { contextOf, fitCanvas } from '../../../screen';

type PaintedCanvasProps = WithOptionalClassName & {
  /** Covers a canvas of so many pixels: called again for another size, and whenever it is another function. */
  paint: (context: CanvasRenderingContext2D, sized: Sized) => void;
};

/** A canvas that shows what `paint` does on it, at whatever size its style gives it. */
export function PaintedCanvas({ paint, className }: PaintedCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas === null) return;
    const observer = new ResizeObserver(() => {
      fitCanvas(canvas);
      paint(contextOf(canvas), canvas);
    });
    observer.observe(canvas);
    return () => {
      observer.disconnect();
    };
  }, [paint]);

  return <canvas ref={canvasRef} {...{ className }} />;
}
