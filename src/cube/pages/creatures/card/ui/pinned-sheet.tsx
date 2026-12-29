import { useEffect, useRef } from 'react';

import { JOTTED_ON } from '@/cube/shared/backend-protocol';
import type { Pinned } from '@/cube/entities/ledger';
import { drawInk, drawSheet, type WithDrawingOf } from '@/cube/features/paper';

import type { WithWaking } from '../../waking';
import { COPY } from '../../words';

/** How many pixels of the picture there are to a unit of the sheet: enough for the widest card on a dense screen. */
const PIXELS = 1.2;
/** How often a drawing the page has yet to get is looked for, in ms. */
const LOOKS_EVERY = 250;

/** A creature, the drawing in its restroom, and where what is drawn on that is found. */
export type PinnedSheetProps = WithDrawingOf & WithWaking & { pinned: Pinned };

/** A picture of the drawing a creature climbs out of, as the wall has it but for the pin; blank until the world has given it. */
export function PinnedSheet({
  waking: { restroom },
  pinned,
  drawingOf,
}: PinnedSheetProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) throw new Error('No canvas to paint a sheet on');
    drawSheet(context, canvas, restroom);
    const timer = setInterval(() => {
      const drawing = drawingOf(restroom, pinned);
      if (drawing === null) return;
      clearInterval(timer);
      drawInk(context, drawing, canvas);
    }, LOOKS_EVERY);
    return () => {
      clearInterval(timer);
    };
  }, [restroom, pinned, drawingOf]);
  return (
    <canvas
      ref={canvasRef}
      aria-label={COPY.picture}
      width={JOTTED_ON.wide * PIXELS}
      height={JOTTED_ON.tall * PIXELS}
    />
  );
}
