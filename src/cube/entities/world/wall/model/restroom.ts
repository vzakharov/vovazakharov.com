import { type Memo, memo } from '@/dice/shared/lib/memo';
import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import { roomsAcross } from '@/cube/shared/lib/room-shape';

import { drawBelow, isPassable } from '../../floor';
import type { RolledMaze } from '../../maze';
import { portalAt } from '../../portal';
import {
  type DoorWall,
  type InRoomOf,
  isRoom,
  isSameWall,
  type Room,
  roomKey,
  type Step,
  stepped,
  STEPS,
  wallAcross,
} from '../../room';

/**
 * Of how many dead ends one is a restroom, whatever the floor. A fifth of a
 * floor's rooms being dead ends, that is one to every 470 rooms or so, a little
 * oftener than portals, by `PORTALS.roomsPerPortal`. The first four or five
 * floors, being small, mostly have none.
 */
const DEAD_ENDS_PER_RESTROOM = 100;

/**
 * The one way into `room` where it is the kind of room that sells — a dead
 * end, no side of it holding a door, a portal's included — and null where it
 * is not.
 */
function onlyWayIn(rolled: RolledMaze, room: Room): Step | null {
  let way: Step | null = null;
  for (const step of STEPS) {
    const beside = stepped(room, step);
    if (!isRoom(room.n, beside.x, beside.y)) continue;
    const wall = wallAcross(room, step);
    const { n, x, y, isEast } = wall;
    const kind = rolled.cutKind(n, {
      across: isEast ? 'east' : 'south',
      x,
      y,
    });
    if (kind === 'door' || portalAt(rolled, wall) !== null) return null;
    if (!isPassable(kind)) continue;
    if (way !== null) return null;
    way = step;
  }
  return way;
}

/** A restroom: its room, and the wall its door is in. */
export type Restroom = InRoomOf & { door: DoorWall };

/** Whether a body sent to a floor by number arrives in `room`, by `arrivedOn`: it is never to open its eyes in a shut one. */
const isArrivedIn = ({ x, y }: Room): boolean => x === 0n && y === 0n;

const memos = new WeakMap<RolledMaze, Memo<Restroom | null>>();

/** `restroomIn`, worked out anew. */
function stoodIn(rolled: RolledMaze, room: Room): Restroom | null {
  if (!isRoom(room.n, room.x, room.y) || isArrivedIn(room)) return null;
  if (rolled.restroomChance.at(room) >= 1 / DEAD_ENDS_PER_RESTROOM) return null;
  if (rolled.groundOf(room) !== 'maze') return null;
  const way = onlyWayIn(rolled, room);
  return way === null ? null : { room, door: wallAcross(room, way) };
}

/**
 * The restroom the law stands in `room`, null where it is another kind of room.
 * Decided from the maze, its doorways and its portals, never from what a
 * restroom's own door makes of them, and never from the ledger: a room sold
 * before the law came to stand a restroom there has the door and stays its
 * owner's.
 */
export function restroomIn(rolled: RolledMaze, room: Room): Restroom | null {
  const kept = memos.get(rolled) ?? memo<Restroom | null>();
  memos.set(rolled, kept);
  return kept(roomKey(room), () => stoodIn(rolled, room));
}

/** How many rooms wide the strip is that `restroomsFrom` goes through. */
const STRIP = 64n;

/** The first `count` restrooms, or all there are, of the strip of rooms going south from `from`, row by row. */
export function restroomsFrom(
  rolled: RolledMaze,
  from: Room,
  count: number,
): Restroom[] {
  const { n, x: west, y: north } = from;
  const found: Restroom[] = [];
  for (let y = north; isRoom(n, west, y); y += 1n) {
    for (let x = west; x < west + STRIP && isRoom(n, x, y); x += 1n) {
      if (found.length === count) return found;
      const restroom = restroomIn(rolled, { n, x, y });
      if (restroom !== null) found.push(restroom);
    }
  }
  return found;
}

/** A place on a floor, as two rolls of `roll.wide()`, whatever the floor's size. */
type Somewhere = { across: bigint; down: bigint };

/**
 * The restroom nearest south of `somewhere` on floor `n`: any part of the floor
 * is as likely as another. Null where the floor ends before there is one.
 */
export function restroomSomewhere(
  rolled: RolledMaze,
  n: number,
  { across, down }: Somewhere,
): Restroom | null {
  const wide = roomsAcross(n);
  const from = { n, x: drawBelow(across, wide), y: drawBelow(down, wide) };
  return restroomsFrom(rolled, from, 1)[0] ?? null;
}

/**
 * A restroom on one of `floors`, each as likely as another: the one the dice
 * under `path` say, the same in every world of the maze, and the next one
 * rolled where that `isTaken`, by its key. Finding one walks a floor's rooms by
 * the hundred, so whoever asks keeps the answer.
 */
export function restroomRolled(
  rolled: RolledMaze,
  path: string,
  floors: readonly number[],
  isTaken: (restroom: string) => boolean,
): Room {
  const rolls = rollWith(
    roll.over(
      roll.key({ nth: roll.int }),
      roll.struct({
        floor: roll.pick(floors.length),
        across: roll.wide(),
        down: roll.wide(),
      }),
    ),
    (each) => pathHash('0')(`${path}/${each}`),
  );
  for (let nth = 0; ; nth += 1) {
    const { floor, ...somewhere } = rolls.at({ nth });
    const n = floors[floor];
    if (n === undefined) throw new RangeError('No floors to roll among');
    const found = restroomSomewhere(rolled, n, somewhere);
    if (found !== null && !isTaken(roomKey(found.room))) return found.room;
  }
}

/**
 * The side of `wall` the restroom whose door is in it is on: 1 for its east or
 * south room, -1 for its west or north one, null where the wall has no such
 * door.
 */
export function restroomBehind(
  rolled: RolledMaze,
  wall: DoorWall,
): 1 | -1 | null {
  const { n, x, y, isEast } = wall;
  const [east, south] = STEPS;
  const near = { n, x, y };
  const isOf = (room: Room): boolean => {
    const restroom = restroomIn(rolled, room);
    return restroom !== null && isSameWall(restroom.door, wall);
  };
  if (isOf(near)) return -1;
  return isOf(stepped(near, isEast ? east : south)) ? 1 : null;
}

/** Whether the door of a restroom is in `wall`, on either side of it. */
export const isRestroomDoor = (rolled: RolledMaze, wall: DoorWall): boolean =>
  restroomBehind(rolled, wall) !== null;
