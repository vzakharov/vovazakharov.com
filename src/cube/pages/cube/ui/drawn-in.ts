import type { WithOnError } from '@/kernel/shared/typings';

import {
  CUBE_BACKEND,
  type Drawing,
  drawingPathOf,
  STROKES,
} from '@/cube/shared/backend-protocol';

import { type DrawingOf, openDrawings } from '../lib/drawings';

/** The drawing the world has in the restroom of key `room`; null where it is out of reach, or has none. */
async function drawnIn(room: string): Promise<Drawing | null> {
  const answer = await fetch(`${CUBE_BACKEND}${drawingPathOf(room)}`).catch(
    // Out of reach, as the socket is too: the page plays on without.
    () => null,
  );
  if (answer?.ok !== true) return null;
  return STROKES.nullable().parse(await answer.json());
}

/** The drawings on the restrooms' walls as the server has them. */
export const worldDrawings = ({ onError }: WithOnError): DrawingOf =>
  openDrawings(drawnIn, onError, () => performance.now());
