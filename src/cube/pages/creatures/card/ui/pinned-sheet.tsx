import { useCallback } from 'react';

import type { Sized } from '@/kernel/shared/typings';

import { PaintedCanvas } from '@/cube/shared/ui';
import { asDrawing } from '@/cube/features/creatures';
import { drawInkedSheet } from '@/cube/features/paper';

import type { WithWaking } from '../../waking';
import { COPY } from '../../words';

/** A picture of the drawing a creature climbs out of, as the wall has it but for the pin. */
export function PinnedSheet({ waking: { restroom, lines } }: WithWaking) {
  const paint = useCallback(
    (context: CanvasRenderingContext2D, sized: Sized): void => {
      drawInkedSheet(context, sized, restroom, asDrawing(lines));
    },
    [restroom, lines],
  );
  return <PaintedCanvas {...{ paint }} label={COPY.picture} />;
}
