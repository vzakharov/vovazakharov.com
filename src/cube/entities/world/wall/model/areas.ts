import {
  type InRoom,
  type InRoomOf,
  isRoom,
  type Room,
  roomKey,
  stepped,
  STEPS,
  wallAcross,
} from '../../room';
import {
  type Corner,
  CORNER_AT,
  CORNERS,
  halfAt,
  SIDE_MIDDLE,
  STRAIGHT,
  turnedCorner,
} from './corner';
import { opens, type Walls } from './walls';

/**
 * A part of a room with no wall in it, so that anything in it is in sight of
 * anything else there: a corner a slanted wall cuts off, or the rest of the
 * room, `corner` null.
 */
export type Area = InRoomOf & { corner: Corner | null };

/** A way from one area straight into another, by the ends of the gap between them in the first one's room. */
export type Gap = {
  into: Area;
  /** The end that is on the side with the next number, going through it. */
  left: InRoom;
  right: InRoom;
};

export const areaKey = ({ room, corner }: Area): string =>
  corner === null ? roomKey(room) : `${roomKey(room)}/${corner}`;

/** The parts of `room` a body can be in: a corner walled in is none. */
export const areasOf = ({ slants = STRAIGHT }: Walls, room: Room): Area[] => [
  { room, corner: null },
  ...slants
    .cutsOf(room)
    .flatMap(({ corner, beyond }) =>
      beyond === null ? [] : [{ room, corner }],
    ),
];

/** The part of `room` at its `corner`. */
const areaAt = (
  { slants = STRAIGHT }: Walls,
  room: Room,
  corner: Corner,
): Area => ({
  room,
  corner: slants.cutsOf(room).some((cut) => cut.corner === corner)
    ? corner
    : null,
});

/** The gaps in the closed wall on `side` of `room`, where halves of it are gone. */
function gapsIn(
  walls: Walls,
  room: Room,
  side: Corner,
): Array<Gap & { from: Area }> {
  const { slants = STRAIGHT } = walls;
  const wall = wallAcross(room, STEPS[side]);
  const beyond = stepped(room, STEPS[side]);
  const middle = SIDE_MIDDLE[side];
  const before = turnedCorner(side, 3);
  return [
    {
      corner: side,
      facing: turnedCorner(side, 1),
      left: CORNER_AT[side],
      right: middle,
    },
    {
      corner: before,
      facing: turnedCorner(side, 2),
      left: middle,
      right: CORNER_AT[before],
    },
  ].flatMap(({ corner, facing, left, right }) =>
    slants.stands(wall, halfAt(side, corner))
      ? []
      : [
          {
            from: areaAt(walls, room, corner),
            into: areaAt(walls, beyond, facing),
            left,
            right,
          },
        ],
  );
}

/** Every way out of `area` into the areas beside it. */
export const gapsOf = (walls: Walls, { room, corner }: Area): Gap[] =>
  CORNERS.flatMap((side): Gap[] => {
    const beyond = stepped(room, STEPS[side]);
    if (!isRoom(beyond.n, beyond.x, beyond.y)) return [];
    if (!opens(walls, room, STEPS[side])) {
      return gapsIn(walls, room, side).filter(
        ({ from }) => from.corner === corner,
      );
    }
    if (corner !== null) return [];
    return [
      {
        into: { room: beyond, corner: null },
        left: CORNER_AT[side],
        right: CORNER_AT[turnedCorner(side, 3)],
      },
    ];
  });
