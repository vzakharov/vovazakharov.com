import { useCallback } from 'react';

import { fillSlots } from '@/kernel/shared/i18n';
import type { Sized } from '@/kernel/shared/typings';

import { shownId } from '@/cube/shared/backend-protocol';
import { PaintedCanvas } from '@/cube/shared/ui';
import { asDrawing } from '@/cube/features/creatures';
import { drawInkedSheet } from '@/cube/features/paper';

import type { WithWaking } from '../../waking';
import { COPY } from '../../words';

/** A picture of the drawing a creature climbs out of, as the wall has it but for the pin, captioned with who drew it. */
export function PinnedSheet({ waking: { restroom, lines, by } }: WithWaking) {
  const paint = useCallback(
    (context: CanvasRenderingContext2D, sized: Sized): void => {
      drawInkedSheet(context, sized, restroom, asDrawing(lines));
    },
    [restroom, lines],
  );
  return (
    <figure>
      <PaintedCanvas {...{ paint }} label={COPY.picture} />
      {by !== undefined && (
        <figcaption>{fillSlots(COPY.by, { name: shownId(by) })}</figcaption>
      )}
    </figure>
  );
}
