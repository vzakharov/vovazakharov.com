import type { GridSquare, Sown } from '@/cube/entities/world';

/** A square of rooms whose walls are wanted, in the maze of one world. */
export type SquareAsked = GridSquare & Sown;

/** The square's walls as `wallsToTell` has them, or why they could not be laid. */
export type SquareLaid = GridSquare &
  ({ kinds: Uint8Array<ArrayBuffer> } | { failed: string });
