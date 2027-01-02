import { useEffect, useRef } from 'react';

import type {
  Labeled,
  Sized,
  WithOptionalClassName,
} from '@/kernel/shared/typings';

import { contextOf, fitCanvas, onRefit } from '../fit-canvas';

type PaintedCanvasProps = WithOptionalClassName &
  Partial<Labeled> & {
    /** Covers a canvas of so many pixels: called again for another size, and whenever it is another function. */
    paint: (context: CanvasRenderingContext2D, sized: Sized) => void;
  };

/** A canvas that shows what `paint` does on it, at whatever size its style gives it. */
export function PaintedCanvas({ paint, className, label }: PaintedCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas === null) return;
    const refits = onRefit(canvas, () => {
      fitCanvas(canvas);
      paint(contextOf(canvas), canvas);
    });
    return () => {
      refits.dispose();
    };
  }, [paint]);

  return <canvas ref={canvasRef} aria-label={label} {...{ className }} />;
}
