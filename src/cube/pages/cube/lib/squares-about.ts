import { roomsAcross } from '@/cube/shared/lib/room-shape';
import {
  CELL_SIDE,
  type GridSquare,
  type Room,
  squareHolding,
  squareKey,
} from '@/cube/entities/world';

const ROUND_ONE = [-1n, 0n, 1n] as const;

/** `square` and those of the eight round it that the floor has rooms in. */
function roundOf({ n, at: { x, y } }: GridSquare): GridSquare[] {
  const last = (roomsAcross(n) - 1n) / BigInt(CELL_SIDE);
  const isOnFloor = (place: bigint) => place >= 0n && place <= last;
  return ROUND_ONE.flatMap((dy) =>
    ROUND_ONE.map((dx) => ({ x: x + dx, y: y + dy })),
  )
    .filter((at) => isOnFloor(at.x) && isOnFloor(at.y))
    .map((at) => ({ n, at }));
}

const distinct = (squares: readonly GridSquare[]): GridSquare[] => [
  ...new Map(squares.map((square) => [squareKey(square), square])).values(),
];

/**
 * The squares a walk from any of `rooms` comes to next, the soonest first:
 * those the rooms are in, those round them, and those that their portals lead
 * to by `ledTo`, with what is round these.
 */
export function squaresAbout(
  rooms: Iterable<Room>,
  ledTo: (square: GridSquare) => readonly GridSquare[],
): GridSquare[] {
  const held = distinct(Array.from(rooms, squareHolding));
  const far = distinct(held.flatMap((square) => ledTo(square)));
  return distinct([
    ...held,
    ...held.flatMap((square) => roundOf(square)),
    ...far,
    ...far.flatMap((square) => roundOf(square)),
  ]);
}
