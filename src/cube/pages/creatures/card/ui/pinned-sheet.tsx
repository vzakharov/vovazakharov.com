import { useCallback, useEffect, useState } from 'react';

<<<<<<< HEAD
import type { Sized } from '@/kernel/shared/typings';

import type { Drawing } from '@/cube/shared/backend-protocol';
import { PaintedCanvas } from '@/cube/shared/ui';
import type { Pinned } from '@/cube/entities/ledger';
import { drawInkedSheet, type WithDrawingOf } from '@/cube/features/paper';
=======
import { JOTTED_ON } from '@/cube/shared/backend-protocol';
import { asDrawing } from '@/cube/features/creatures';
import { drawInk, drawSheet } from '@/cube/features/paper';
>>>>>>> 23d235f0d93fcb5334b2fbb6d716adeec7fa607b

import type { WithWaking } from '../../waking';
import { COPY } from '../../words';

<<<<<<< HEAD
/** How often a drawing the page has yet to get is looked for, in ms. */
const LOOKS_EVERY = 250;

const BLANK: Drawing = [];

export type PinnedSheetProps = WithDrawingOf & WithWaking & { pinned: Pinned };

/** A picture of the drawing a creature climbs out of, as the wall has it but for the pin; blank until the world has given it. */
export function PinnedSheet({
  waking: { restroom },
  // Every asking of the world makes another `pinned` of the same drawing, so
  // the effect depends on what is in it.
  pinned: { pinnedAt, redrawn },
  drawingOf,
}: PinnedSheetProps) {
  const [drawing, setDrawing] = useState(BLANK);
  useEffect(() => {
    const timer = setInterval(() => {
      const given = drawingOf(restroom, { pinnedAt, redrawn });
      if (given === null) return;
      clearInterval(timer);
      setDrawing(given);
    }, LOOKS_EVERY);
    return () => {
      clearInterval(timer);
    };
  }, [restroom, pinnedAt, redrawn, drawingOf]);
  const paint = useCallback(
    (context: CanvasRenderingContext2D, sized: Sized): void => {
      drawInkedSheet(context, sized, restroom, drawing);
    },
    [restroom, drawing],
=======
/** How many pixels of the picture there are to a unit of the sheet. */
const PIXELS = 1.2;

/** A picture of the drawing a creature climbs out of, as the wall has it but for the pin. */
export function PinnedSheet({ waking: { restroom, lines } }: WithWaking) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) throw new Error('No canvas to paint a sheet on');
    drawSheet(context, canvas, restroom);
    drawInk(context, asDrawing(lines), canvas);
  }, [restroom, lines]);
  return (
    <canvas
      ref={canvasRef}
      aria-label={COPY.picture}
      width={JOTTED_ON.wide * PIXELS}
      height={JOTTED_ON.tall * PIXELS}
    />
>>>>>>> 23d235f0d93fcb5334b2fbb6d716adeec7fa607b
  );
  return <PaintedCanvas {...{ paint }} label={COPY.picture} />;
}
