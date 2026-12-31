import type { WithOnError } from '@/kernel/shared/typings';

import {
  type Drawing,
  drawingPathOf,
  strokesSchema,
} from '@/cube/shared/backend-protocol';
import { asked } from '@/cube/shared/lib/asked';

import { type DrawingOf, openDrawings, type WithHung } from '../lib/drawings';

/** The drawing the world has in the restroom of key `room`; null where it is out of reach, or has none. */
<<<<<<< HEAD
const drawnIn = async (room: string): Promise<Drawing | null> =>
  asked(drawingPathOf(room), STROKES.nullable());
=======
async function drawnIn(room: string): Promise<Drawing | null> {
  const answer = await fetch(`${CUBE_BACKEND}${drawingPathOf(room)}`).catch(
    // Out of reach, as the socket is too: the page plays on without.
    () => null,
  );
  if (answer?.ok !== true) return null;
  return strokesSchema.nullable().parse(await answer.json());
}
>>>>>>> 23d235f0d93fcb5334b2fbb6d716adeec7fa607b

/** The drawings on the restrooms' walls as the server has them, but for the player's own of `hung`. */
export const worldDrawings = (
  { onError }: WithOnError,
  hung?: WithHung,
): DrawingOf => openDrawings(drawnIn, onError, () => performance.now(), hung);
