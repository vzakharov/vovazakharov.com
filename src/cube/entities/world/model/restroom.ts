import { type Memo, memo } from '@/dice/shared/lib/memo';

import { roomsAcross } from '@/cube/shared/lib/room-shape';

import { cutKind, isPassable } from './doorways';
import type { RolledMaze } from './maze';
import { portalAt } from './portals';
import {
  type Cell,
  type InRoomOf,
  isRoom,
  type Room,
  roomKey,
  type Step,
  stepped,
  STEPS,
} from './room';
import { type DoorWall, isSameWall, wallAcross } from './wall-frame';

/**
 * The floors with restrooms: those whose theme is a public place people spend
 * hours in — a school, a pool, an arcade, a cinema, the metro, glow golf, a
 * supermarket, a conference hotel, an underpass, an aquarium, an airport, a
 * ball pit, a gymnasium, a mall, an ice rink, a casino. Floor 13 has none,
 * being a bathroom throughout.
 */
export const RESTROOM_FLOORS: ReadonlySet<number> = new Set([
  3, 4, 10, 16, 20, 22, 25, 26, 27, 28, 32, 33, 39, 45, 51, 58,
]);

/**
 * How many rooms a block of a floor is across, east and south: one restroom
 * each, a floor narrower than a block being one. At 512 rooms, restrooms come
 * about as often as portals do, by `PORTALS.roomsPerPortal`.
 */
const BLOCK: Cell = { x: 32n, y: 16n };

const lesser = (a: bigint, b: bigint): bigint => (a < b ? a : b);

/** How many rooms a block of floor `n` is across. */
const blockSpan = (n: number): Cell => ({
  x: lesser(BLOCK.x, roomsAcross(n)),
  y: lesser(BLOCK.y, roomsAcross(n)),
});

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
    const kind = cutKind(rolled, n, {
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

/**
 * The restroom of `block`, a block of floor `n` by where it is in blocks: of
 * its rooms, tried in an order the block rolls, the first with an `onlyWayIn`;
 * null where none has. The order starts anywhere and goes by an odd stride,
 * and a block holds a power of two rooms, so it comes to every one of them.
 */
function foundIn(rolled: RolledMaze, block: Room): Restroom | null {
  const { n, x, y } = block;
  const span = blockSpan(n);
  const count = span.x * span.y;
  const { from, by } = rolled.restroom.at(block);
  const [west, north] = [x * span.x, y * span.y];
  const stride = 2n * BigInt(by) + 1n;
  for (let tried = 0n; tried < count; tried += 1n) {
    const at = (BigInt(from) + tried * stride) % count;
    const room = { n, x: west + (at % span.x), y: north + at / span.x };
    if (isArrivedIn(room)) continue;
    const way = onlyWayIn(rolled, room);
    if (way !== null) return { room, door: wallAcross(room, way) };
  }
  return null;
}

const memos = new WeakMap<RolledMaze, Memo<Restroom | null>>();

/**
 * The restroom of the block of its floor `room` is in, null where the floor or
 * the block has none. Decided from the maze, its doorways and its portals,
 * never from what a restroom's own door makes of them, and never from the
 * ledger: a room sold before the law came to stand a restroom there has the
 * door and stays its owner's.
 */
export function restroomBy(rolled: RolledMaze, room: Room): Restroom | null {
  const { n, x, y } = room;
  if (!RESTROOM_FLOORS.has(n)) return null;
  const kept = memos.get(rolled) ?? memo<Restroom | null>();
  memos.set(rolled, kept);
  const span = blockSpan(n);
  const block = { n, x: x / span.x, y: y / span.y };
  return kept(roomKey(block), () => foundIn(rolled, block));
}

/** The restrooms of the first `count` blocks of floor `n`, or of all it has: eight blocks to a row, the rows from the north. */
export function restroomsOf(
  rolled: RolledMaze,
  n: number,
  count: number,
): Restroom[] {
  const { x: wide, y: tall } = blockSpan(n);
  const perRow = lesser(8n, roomsAcross(n) / wide);
  const blocks = lesser(BigInt(count), (perRow * roomsAcross(n)) / tall);
  return Array.from({ length: Number(blocks) }, (_, i) => {
    const block = BigInt(i);
    const [x, y] = [(block % perRow) * wide, (block / perRow) * tall];
    return restroomBy(rolled, { n, x, y });
  }).flatMap((restroom) => restroom ?? []);
}

/** The restroom the law stands in `room` itself, null where it is another kind of room. */
export function restroomIn(rolled: RolledMaze, room: Room): Restroom | null {
  const near = restroomBy(rolled, room);
  return near !== null && roomKey(near.room) === roomKey(room) ? near : null;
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
  if (!RESTROOM_FLOORS.has(wall.n)) return null;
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
