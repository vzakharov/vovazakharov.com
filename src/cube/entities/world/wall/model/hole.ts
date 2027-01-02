import { type Memo, memo } from '@/dice/shared/lib/memo';

import { maze } from '../../maze';
import { type InRoom, type Room, roomKey } from '../../room';
import { type Corner, CORNER_AT, cutOn, turnedCorner } from './corner';
import { mazeDoored } from './doorway';
import { seals } from './seals';
import type { World } from './world';

export type Quarter = { qx: 0 | 1; qy: 0 | 1 };

/** A thing of one quarter of a room's slab: its hole. */
export type InQuarter = { quarter: Quarter };

/** The middle of a hole in `quarter`, in its room's frame. */
export const holeMiddle = ({ qx, qy }: Quarter): InRoom => ({
  u: (qx + 0.5) / 2,
  v: (qy + 0.5) / 2,
});

/** How far `at` is from the middle of the hole in `quarter` of its room, along whichever axis it is farther. */
export function fromHole({ u, v }: InRoom, quarter: Quarter): number {
  const middle = holeMiddle(quarter);
  return Math.max(Math.abs(u - middle.u), Math.abs(v - middle.v));
}

export const QUARTERS: readonly Quarter[] = [
  { qx: 0, qy: 0 },
  { qx: 1, qy: 0 },
  { qx: 0, qy: 1 },
  { qx: 1, qy: 1 },
];

/** The room of the floor below that lies under `quarter` of `room`. */
export const under = ({ n, x, y }: Room, { qx, qy }: Quarter): Room => ({
  n: n + 1,
  x: 2n * x + BigInt(qx),
  y: 2n * y + BigInt(qy),
});

/** Which corner of its room a quarter is in, in the order of `QUARTERS`. */
const QUARTER_CORNERS = [2, 3, 1, 0] as const satisfies readonly Corner[];

/** The quarter of a room at its `corner`. */
export const quarterAt = (corner: Corner): Quarter => {
  const { u, v } = CORNER_AT[corner];
  return { qx: u === 1 ? 1 : 0, qy: v === 1 ? 1 : 0 };
};

/** How a hole moves round a room off a corner cut away: across it, then on to the first one whole. */
const TURNS = [0, 2, 3, 1] as const;

/** The quarter a hole committed to at `corner` of `room` is in: there, unless a slanted wall runs across it. */
function clearOf(world: World, room: Room, corner: Corner): Quarter {
  const { slants } = mazeDoored(maze(world));
  const cuts = slants.cutsOf(room);
  const whole = TURNS.map((quarters) => turnedCorner(corner, quarters)).find(
    (one) => cutOn(cuts, one) === undefined,
  );
  if (whole === undefined)
    throw new Error(`No whole corner in room ${roomKey(room)}`);
  return quarterAt(whole);
}

/**
 * The quarter of room `(x, y)` on floor `n` that holds floor `n`'s hole, or
 * null when the room has none (always on the last floor, which has no hole).
 */
export async function holeQuarter(
  world: World,
  n: number,
  x: bigint,
  y: bigint,
): Promise<Quarter | null> {
  const committed = world.holes[n - 1];
  if (committed === undefined) return null;
  const { hole } = seals(world.seed);
  const hashes = await Promise.all(
    QUARTERS.map(async ({ qx, qy }) =>
      hole.at({ n, x: 2n * x + BigInt(qx), y: 2n * y + BigInt(qy) }),
    ),
  );
  const corner = QUARTER_CORNERS[hashes.indexOf(committed)];
  return corner === undefined ? null : clearOf(world, { n, x, y }, corner);
}

/** The holes of each world asked about lately: one takes four hashes to find, and a view down a long hall has hundreds of rooms. */
const found = new WeakMap<World, Memo<Promise<Quarter | null>>>();

/** `holeQuarter` of `room`, worked out once for as long as it is remembered. */
async function foundIn(world: World, room: Room): Promise<Quarter | null> {
  const quarterOf = found.get(world) ?? memo();
  found.set(world, quarterOf);
  return quarterOf(roomKey(room), async () =>
    holeQuarter(world, room.n, room.x, room.y),
  );
}

/** A hole lookup over the rooms it was resolved for; any other room throws. */
export type HoleOf = (room: Room) => Quarter | null;

/** Resolves the hole quarter of every room in `rooms` at once. */
export async function holesOf(
  world: World,
  rooms: readonly Room[],
): Promise<HoleOf> {
  const quarters = new Map(
    await Promise.all(
      rooms.map(
        async (room) => [roomKey(room), await foundIn(world, room)] as const,
      ),
    ),
  );
  return (room) => {
    const quarter = quarters.get(roomKey(room));
    if (quarter === undefined) {
      throw new Error(`No hole resolved for room ${roomKey(room)}`);
    }
    return quarter;
  };
}
