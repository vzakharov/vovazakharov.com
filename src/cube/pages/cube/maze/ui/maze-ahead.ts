import { pick } from '@/kernel/shared/lib/collections';

import {
  type GridSquare,
  maze,
  planted,
  type Room,
  roomKey,
  type Setting,
  squareHolding,
  squareKey,
  squaresLedTo,
} from '@/cube/entities/world';
import { plantedWalls } from '@/cube/features/player';

import { heldRooms, tellHeld } from '../lib/room-held';
<<<<<<< HEAD:src/cube/pages/cube/ui/maze-ahead.ts
import { roomsNext } from '../lib/rooms-about';
import { squaresAbout } from '../lib/squares-about';
import { openAsking } from './asked-worker';
import type { MazeAhead } from './maze-ahead-protocol';
=======
import { roomsNext, squaresAbout } from '../lib/rooms-about';
import type { LaidAhead, SquareAsked, ViewAsked } from './maze-ahead-protocol';
>>>>>>> origin/main:src/cube/pages/cube/maze/ui/maze-ahead.ts

const rolled = maze(planted);

/** The key of the view from `seat`, which is no square's. */
const viewKey = (seat: Room): string => `from ${roomKey(seat)}`;

/** The page's one worker that lays and furnishes, the page doing both as it needs them once there is none. */
const layer = openAsking<MazeAhead>(
  'maze ahead',
  () =>
    new Worker(new URL('maze-ahead-worker.ts', import.meta.url), {
      type: 'module',
    }),
  (laid) => {
    if ('held' in laid) {
      for (const held of laid.held) tellHeld(held);
      return viewKey(laid.seat);
    }
    rolled.tell(laid, laid.kinds);
    return squareKey(laid);
  },
);

/** What resolves once `square` is laid, having it laid; null where it is, or is left to the page. */
const laying = (square: GridSquare): Promise<void> | null =>
  layer.isGone() || rolled.isTold(square)
    ? null
    : layer.ask(squareKey(square), () => ({
        ...pick(square, 'n', 'at'),
        ...pick(planted, 'seed', 'maze'),
      }));

/**
 * Has the planted maze laid about `rooms`, and past their portals as they lead
 * at `epochMs`, in a worker, ahead of who walks there. Resolves once all of it
 * is; what is asked of the maze before then is worked out on the spot, at the
 * cost of frames, and is the same.
 */
export async function layAhead(
  rooms: Iterable<Room>,
  epochMs: number,
): Promise<void> {
  const squares = squaresAbout(rooms, (square) =>
    squaresLedTo(rolled, square, epochMs),
  );
  await Promise.all(squares.map(async (square) => laying(square)));
}

/**
 * Has the rooms an eye in `seat` sees furnished in the worker, after all that
 * is asked of it already. Resolves once they are; a room drawn before then is
 * furnished on the spot, at the cost of frames, and is the same.
 */
const furnishAhead = async (seat: Room): Promise<void> =>
  layer.ask(viewKey(seat), () => ({ seat, known: heldRooms() }));

/** `layAhead` about `seat`, then `furnishAhead` from it: what building the view from there takes. */
export async function readyAhead(seat: Room, epochMs: number): Promise<void> {
  await layAhead([seat], epochMs);
  await furnishAhead(seat);
}

/** `furnishAhead` from each room a body in `room`, its hole in `hole`, may be in next. */
export async function furnishRound({ room, hole }: Setting): Promise<void> {
  const seats = roomsNext(plantedWalls, room, hole);
  await Promise.all(seats.map(async (seat) => furnishAhead(seat)));
}

/** Whether the walls about `room` cost nothing to ask for. Has them laid if not. */
export const isLaid = (room: Room): boolean =>
  laying(squareHolding(room)) === null;
