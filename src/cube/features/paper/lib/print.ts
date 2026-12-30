import type { Sized } from '@/kernel/shared/typings';

import type { SheetCut } from '@/cube/entities/world';

import type { Inking } from './ink';
import type { Papering } from './sheet-paper';

/** What printing on paper asks of a 2D canvas context, on or off screen. */
type Printing = Papering &
  Inking &
  Pick<CanvasRenderingContext2D, 'closePath' | 'clip' | 'setLineDash'>;

/** Covers a canvas of so many pixels, corner to corner. */
export type Paints = (context: Printing, sized: Sized) => void;

/** A piece of paper: how it is cut, and what covers either side of it. */
export type Print = { cut: SheetCut; face: Paints; back: Paints };

/** What is printed on a piece of paper; null for a sheet to draw on. */
export type WithPrinted = { printed: Print | null };
