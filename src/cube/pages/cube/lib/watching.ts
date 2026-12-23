import {
  FIRST_AUDIBLE_FLOOR,
  FIRST_SHARED_FLOOR,
} from '@/cube/shared/backend-protocol';
import {
  DEEPEST_FLOOR,
  isRoom,
  parent,
  type Room,
  roomKey,
} from '@/cube/entities/world';

export type Rooms = ReadonlyMap<string, Room>;

/** Within how many room sides a footstep is heard. */
export const EARSHOT = 3;

/** Within how many rooms, walls or not, a body is followed: a scream carries. */
const FOLLOWED_WITHIN = 8;

/** All rooms within reach of any point of a square of width `span`. */
function around(
  rooms: Map<string, Room>,
  { n, x, y }: Room,
  reach: number,
  span = 1,
): void {
  for (let dx = -reach; dx < span + reach; dx += 1) {
    for (let dy = -reach; dy < span + reach; dy += 1) {
      const room = { n, x: x + BigInt(dx), y: y + BigInt(dy) };
      if (isRoom(n, room.x, room.y)) rooms.set(roomKey(room), room);
    }
  }
}

/**
 * The rooms whose bodies the page follows from `at`: those in sight, and those
 * about it, behind walls too. Exact distance is measured at each sound.
 */
export function watchedFrom(at: Room, seen: Rooms, beyond?: Rooms): Rooms {
  const rooms = new Map([...seen, ...(beyond ?? [])]);
  around(rooms, at, FOLLOWED_WITHIN);
  return rooms;
}

/** Whether an eye on floor `eye` sees the players on floor `n`. */
export const seesPlayers = (eye: number, n: number): boolean =>
  Math.min(eye, n) >= FIRST_SHARED_FLOOR;

/** Additional rooms heard through slabs. One room covers four on the floor below. */
export function throughSlabs(at: Room, watched: Rooms): Rooms {
  const rooms = new Map<string, Room>();
  if (at.n < FIRST_AUDIBLE_FLOOR) return rooms;
  if (at.n > FIRST_AUDIBLE_FLOOR) {
    around(rooms, parent(at), Math.ceil(EARSHOT / 2));
  }
  if (at.n < DEEPEST_FLOOR) {
    around(rooms, { n: at.n + 1, x: 2n * at.x, y: 2n * at.y }, EARSHOT * 2, 2);
  }
  // A player in sight already sends every step with their normal movements.
  for (const [key, { n }] of watched) {
    if (seesPlayers(at.n, n)) rooms.delete(key);
  }
  return rooms;
}
