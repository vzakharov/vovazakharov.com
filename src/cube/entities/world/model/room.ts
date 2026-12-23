import { roomsAcross } from '@/cube/shared/lib/room-shape';

/** A room's place on its floor's grid, by BigInt index: `x` east, `y` south. */
export type Cell = { x: bigint; y: bigint };

/** The floor a thing is on, counting down from 1 at the top. */
export type Floored = { n: number };

/** A room of floor `n`. */
export type Room = Cell & Floored;

/** A thing of one room: a pill taken in it, a sign hung in it. */
export type InRoomOf = { room: Room };

/** Whether `(x, y)` is a room of floor `n`. */
export const isRoom = (n: number, x: bigint, y: bigint): boolean => {
  const rooms = roomsAcross(n);
  return x >= 0n && y >= 0n && x < rooms && y < rooms;
};

/** A key naming one room, for sets and maps of rooms. */
export const roomKey = ({ n, x, y }: Room): string => `${n}/${x}/${y}`;

/** The room `key` names, a `roomKey` or one the wire's `ROOM_KEY` let through. */
export function roomAt(key: string): Room {
  const [n, x, y] = key.split('/');
  if (n === undefined || x === undefined || y === undefined)
    throw new Error(`Not a room's key: ${key}`);
  return { n: Number(n), x: BigInt(x), y: BigInt(y) };
}
