import { roomsAcross } from '@/cube/shared/lib/room-shape';

/** A room's place on its floor's grid, by BigInt index: `x` east, `y` south. */
export type Cell = { x: bigint; y: bigint };

export const isSameCell = (a: Cell, b: Cell): boolean =>
  a.x === b.x && a.y === b.y;

/** The square of `across` by `across` cells that `first` begins, row by row. */
export const cellsFrom = ({ x, y }: Cell, across: number): Cell[] =>
  Array.from({ length: across * across }, (_, i) => ({
    x: x + BigInt(i % across),
    y: y + BigInt(Math.floor(i / across)),
  }));

/** The floor a thing is on, counting down from 1 at the top. */
export type Floored = { n: number };

/** A room of floor `n`. */
export type Room = Cell & Floored;

/** What looks, furnishes and sounds a room: the theme of a floor, by its number. */
export type Dressed = { dress: number };

/** A floor's rooms of one dress. */
export type Worn = Floored & Dressed;

/** A thing of one room: a pill taken in it, a sign hung in it. */
export type InRoomOf = { room: Room };

/** Whether `(x, y)` is a room of floor `n`. */
export const isRoom = (n: number, x: bigint, y: bigint): boolean => {
  const rooms = roomsAcross(n);
  return x >= 0n && y >= 0n && x < rooms && y < rooms;
};

/** The four steps to a neighbour, clockwise seen from above: east first. */
export const STEPS = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
] as const;
export type Step = (typeof STEPS)[number];
/** Something on one side of a room. */
export type Sided = { step: Step };
/** One side of one room. */
export type RoomSide = InRoomOf & Sided;

/** The room one step from `room` towards `[dx, dy]`. */
export const stepped = ({ n, x, y }: Room, [dx, dy]: Step): Room => ({
  n,
  x: x + BigInt(dx),
  y: y + BigInt(dy),
});

/** A key naming one room, for sets and maps of rooms. */
export const roomKey = ({ n, x, y }: Room): string => `${n}/${x}/${y}`;

export const distinctRooms = (rooms: readonly Room[]): Room[] => [
  ...new Map(rooms.map((room) => [roomKey(room), room])).values(),
];

/** The room `key` names, a `roomKey` or one the wire's `roomKeySchema` let through. */
export function roomAt(key: string): Room {
  const [n, x, y] = key.split('/');
  if (n === undefined || x === undefined || y === undefined)
    throw new Error(`Not a room's key: ${key}`);
  return { n: Number(n), x: BigInt(x), y: BigInt(y) };
}

/** The room of floor `n − 1` over `room`. */
export const parent = ({ n, x, y }: Room): Room => ({
  n: n - 1,
  x: x >> 1n,
  y: y >> 1n,
});

const across = (a: bigint, b: bigint): bigint => (a > b ? a - b : b - a);

/** How many rooms on from `a` its floor's room `b` is, going straight whatever stands between. */
export const straightSteps = (a: Room, b: Room): bigint =>
  across(a.x, b.x) + across(a.y, b.y);
