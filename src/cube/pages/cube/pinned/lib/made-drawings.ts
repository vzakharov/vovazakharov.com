import { asDrawing, madeOf } from '@/cube/features/happenings';

import type { DrawingOf } from '../../paper';

/** `drawingOf`, but for what a creature climbs out of, which the code has. */
export const drawingsMade =
  (drawingOf: DrawingOf): DrawingOf =>
  (room, pinned) => {
    const creature = madeOf(pinned);
    return creature === null
      ? drawingOf(room, pinned)
      : asDrawing(creature.lines);
  };
