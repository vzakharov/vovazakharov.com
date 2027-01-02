import { pick } from '@/kernel/shared/lib/collections';

import { openAsking } from '@/cube/shared/web-worker';
import {
  type DoorWall,
  type GridSquare,
  maze,
  planted,
  type Room,
  roomBeyond,
  roomKey,
  type Settings,
  squareHolding,
  squareKey,
  squaresLedTo,
  wayThrough,
} from '@/cube/entities/world';
import { plantedWalls } from '@/cube/features/player';

import { heldRooms, tellHeld } from '../lib/room-held';
import { isSeen, tellSeen, viewFrom } from '../lib/room-seen';
import {
  roomsNext,
  squaresAbout,
  squaresDrawn,
  throughHoles,
} from '../lib/rooms-about';
import type { MazeAhead } from './maze-ahead-protocol';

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
      tellSeen(laid.seat, laid.seen);
      for (const held of laid.held) tellHeld(held);
      return viewKey(laid.seat);
    }
    rolled.tell(laid, laid);
    return squareKey(laid);
  },
);

/** What resolves once `square` is laid, having it laid; null where it is, or is left to the page. */
const laying = (square: GridSquare, isUrgent = false): Promise<void> | null =>
  layer.isGone() || rolled.isTold(square)
    ? null
    : layer.ask(
        squareKey(square),
        () => ({
          ...pick(square, 'n', 'at'),
          ...pick(planted, 'seed', 'maze'),
        }),
        isUrgent,
      );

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

/** Has the rooms an eye in `seat` sees told and furnished in the worker. Resolves once they are. */
const furnishAhead = async (seat: Room, isUrgent = false): Promise<void> =>
  isSeen(seat)
    ? undefined
    : layer.ask(viewKey(seat), () => ({ seat, known: heldRooms() }), isUrgent);

/** `furnishAhead` from `seat`, then all laid that its view is drawn from. */
async function readyFrom(seat: Room): Promise<void> {
  await furnishAhead(seat, true);
  const { view } = await throughHoles(viewFrom(seat), seat.n);
  await Promise.all(
    squaresDrawn(view).map(async (square) => laying(square, true)),
  );
}

/**
 * Has ready in the worker, before all else asked of it, whatever building the
 * view from `seat` takes, from the rooms `past` it and through the door
 * `opened` too if one is. Resolves once it is: built then, the view costs the
 * page's thread none of the working out.
 */
export async function readyAhead(
  seat: Room,
  opened: DoorWall | null = null,
  past: readonly Room[] = [],
): Promise<void> {
  const behind = opened === null ? [] : [roomBeyond(wayThrough(opened, seat))];
  const seats = [seat, ...behind, ...past];
  await Promise.all(seats.map(async (one) => readyFrom(one)));
}

/**
 * Has ready, once nothing is asked for before it, the views from where an eye
 * may be `next`, then the squares about the `rooms` it sees by now, as their
 * portals lead at `epochMs`.
 */
export async function viewsAhead(
  rooms: ReadonlyMap<string, Room>,
  next: readonly Room[],
  epochMs: number,
): Promise<void> {
  await Promise.all([
    ...next.map(async (one) => furnishAhead(one)),
    layAhead(rooms.values(), epochMs),
  ]);
}

/** `viewsAhead` for a walk out of `seat`, past the `rooms` drawn from there. */
export async function walkAhead(
  { rooms, settingOf }: Settings & { rooms: ReadonlyMap<string, Room> },
  seat: Room,
  epochMs: number,
): Promise<void> {
  const hole = settingOf(seat)?.hole ?? null;
  await viewsAhead(rooms, roomsNext(plantedWalls, seat, hole), epochMs);
}

/** Whether the walls about `room` cost nothing to ask for. Has them laid if not. */
export const isLaid = (room: Room): boolean =>
  laying(squareHolding(room)) === null;
