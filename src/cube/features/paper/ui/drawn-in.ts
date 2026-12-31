import type { WithOnError } from '@/kernel/shared/typings';

import {
  type Drawing,
  drawingPathOf,
  strokesSchema,
} from '@/cube/shared/backend-protocol';
import { asked } from '@/cube/shared/lib/asked';

import { type DrawingOf, openDrawings, type WithHung } from '../lib/drawings';

/** The drawing the world has in the restroom of key `room`; null where it is out of reach, or has none. */
const drawnIn = async (room: string): Promise<Drawing | null> =>
  asked(drawingPathOf(room), strokesSchema.nullable());

/** The drawings on the restrooms' walls as the server has them, but for the player's own of `hung`. */
export const worldDrawings = (
  { onError }: WithOnError,
  hung?: WithHung,
): DrawingOf => openDrawings(drawnIn, onError, () => performance.now(), hung);
