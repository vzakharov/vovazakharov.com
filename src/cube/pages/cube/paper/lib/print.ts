import type { Sized } from '@/kernel/shared/typings';

import type { Cut } from '@/cube/entities/world';

import type { Inking } from './ink';
import type { Papering } from './sheet-paper';

/** What printing on paper asks of a 2D canvas context, on or off screen. */
type Printing = Papering &
  Inking &
  Pick<CanvasRenderingContext2D, 'closePath' | 'clip' | 'setLineDash'>;

/** Covers a canvas of so many pixels, corner to corner. */
export type Paints = (context: Printing, sized: Sized) => void;

/** A piece of paper no player draws on: how it is cut, and what is printed on either side of it. */
export type Print = { cut: Cut; face: Paints; back: Paints };

/** What is printed on a sheet of paper; null for one of a player's own, to draw on. */
export type WithPrinted = { printed: Print | null };
