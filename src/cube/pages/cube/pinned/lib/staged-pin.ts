import type { Altered, Pinned, PinnedThere } from '@/cube/entities/ledger';

import type { DrawingOf, WithDrawing } from '../../paper';

/**
 * A sheet a script hangs in the `restroom` of that key, in place of the
 * world's: what the ledger would say of it, and what is drawn on it. Another
 * drawing hung there is one of another moment, as in the world.
 */
export type StagedPin = Pinned & WithDrawing & PinnedThere;

/** `world` with the sheet `staged` in it, if any. */
export function worldWith(world: Altered, staged?: StagedPin): Altered {
  if (staged === undefined) return world;
  const drawings = new Map(world.drawings).set(staged.restroom, staged);
  return { ...world, drawings };
}

/** `drawingOf`, but for the sheet that is `staged` just then. */
export const drawingsWith =
  (drawingOf: DrawingOf, staged: () => StagedPin | undefined): DrawingOf =>
  (room, pinned) => {
    const sheet = staged();
    return sheet?.restroom === room ? sheet.drawing : drawingOf(room, pinned);
  };
