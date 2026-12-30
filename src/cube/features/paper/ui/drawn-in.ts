import type { WithOnError } from '@/kernel/shared/typings';

import {
  CUBE_BACKEND,
  type Drawing,
  drawingPathOf,
  strokesSchema,
} from '@/cube/shared/backend-protocol';

import { type DrawingOf, openDrawings, type WithHung } from '../lib/drawings';

/** The drawing the world has in the restroom of key `room`; null where it is out of reach, or has none. */
async function drawnIn(room: string): Promise<Drawing | null> {
  const answer = await fetch(`${CUBE_BACKEND}${drawingPathOf(room)}`).catch(
    // Out of reach, as the socket is too: the page plays on without.
    () => null,
  );
  if (answer?.ok !== true) return null;
  return strokesSchema.nullable().parse(await answer.json());
}

/** The drawings on the restrooms' walls as the server has them, but for the player's own of `hung`. */
export const worldDrawings = (
  { onError }: WithOnError,
  hung?: WithHung,
): DrawingOf => openDrawings(drawnIn, onError, () => performance.now(), hung);
