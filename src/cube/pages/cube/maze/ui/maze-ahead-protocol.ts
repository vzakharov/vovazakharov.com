import type { GridSquare, Room, Sight, Sown } from '@/cube/entities/world';

import type { RoomHeld } from '../lib/room-held';

/** A square of rooms whose walls are wanted, in the maze of one world. */
export type SquareAsked = GridSquare & Sown;

/** Where an eye would look round from. */
type Seated = { seat: Room };

/** What is seen from `seat` is wanted, and what its rooms hold but for those `known`, by `roomKey`. */
export type ViewAsked = Seated & { known: readonly string[] };

/** The answer to one question. */
export type LaidAhead =
  /** The square's walls as `wallsToTell` has them. */
  | (GridSquare & { kinds: Uint8Array<ArrayBuffer> })
  | (Seated & { seen: Sight; held: readonly RoomHeld[] });

export type MazeAhead = {
  question: SquareAsked | ViewAsked;
  answer: LaidAhead;
};
