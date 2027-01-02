import { roomsAcross } from '@/cube/shared/lib/room-shape';
import {
  CELL_SIDE,
  distinctSquares,
  type GridSquare,
  type HoleOf,
  holesOf,
  isRoom,
  type Laid,
  opens,
  planted,
  type Quarter,
  type Room,
  type Sight,
  slabRooms,
  squareHolding,
  stepped,
  STEPS,
  under,
  type View,
  wallAcross,
  withBelow,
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

/** `seen` of the planted world from floor `n` with what its holes show of the floor below, and the hole of each room of it. */
export async function throughHoles(
  seen: Sight,
  n: number,
): Promise<{ view: View; holeOf: HoleOf }> {
  const holeAbove = await holesOf(planted, slabRooms(seen));
  const view = withBelow(seen, holeAbove);
  const holeBelow = await holesOf(planted, view.below);
  return {
    view,
    holeOf: (room) => (room.n > n ? holeBelow(room) : holeAbove(room)),
  };
}

/**
 * The rooms a body in `room`, whose hole is in `hole`, may be in next: past
 * each of its sides with no wall or with a door, and under the hole.
 */
export function roomsNext(
  walls: Laid,
  room: Room,
  hole: Quarter | null,
): Room[] {
  const ways = STEPS.filter(
    (step) => opens(walls, room, step) || walls.isDoor(wallAcross(room, step)),
  );
  return [
    ...ways.map((step) => stepped(room, step)),
    ...(hole === null ? [] : [under(room, hole)]),
  ];
}

/** How many rooms past those drawn their drawing asks about: a slanted wall is there or not by what is round it. */
const ASKED_PAST = 2n;

const ASKED_ROUND = [-ASKED_PAST, ASKED_PAST].flatMap((east) =>
  [-ASKED_PAST, ASKED_PAST].map((south) => ({ east, south })),
);

/** The squares all that is drawn of `view` is read from. */
export const squaresDrawn = (view: View): GridSquare[] =>
  distinctSquares(
    [...slabRooms(view), ...view.below]
      .flatMap(({ n, x, y }) =>
        ASKED_ROUND.map(({ east, south }) => ({
          n,
          x: x + east,
          y: y + south,
        })),
      )
      .filter(({ n, x, y }) => isRoom(n, x, y))
      .map((room) => squareHolding(room)),
  );

/**
 * The squares a walk from any of `rooms` comes to next, the soonest first:
 * those the rooms are in, those round them, and those that their portals lead
 * to by `ledTo`, with what is round these.
 */
export function squaresAbout(
  rooms: Iterable<Room>,
  ledTo: (square: GridSquare) => readonly GridSquare[],
): GridSquare[] {
  const held = distinctSquares(Array.from(rooms, squareHolding));
  const far = distinctSquares(held.flatMap((square) => ledTo(square)));
  return distinctSquares([
    ...held,
    ...held.flatMap((square) => roundOf(square)),
    ...far,
    ...far.flatMap((square) => roundOf(square)),
  ]);
}
