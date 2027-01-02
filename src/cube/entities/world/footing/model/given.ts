import type { RolledMaze } from '../../maze';
import { type Room, roomKey, type Step, stepped, STEPS } from '../../room';
import {
  type Corner,
  CORNER_AT,
  roomsBeside,
  SIDE_MIDDLE,
  type Slanted,
  turnedCorner,
} from '../../wall';
import { type Convex, convexSides, type Segment } from './convex';

/** Whether a room of a maze is down on the bed but for its steps. */
export const lowIn =
  ({ groundOf }: RolledMaze) =>
  (room: Room): boolean => {
    const ground = groundOf(room);
    return ground === 'tunnel' || ground === 'niche';
  };

/** What of a room is past the slanted wall across its `corner`: its first two sides are on those of the room, clockwise. */
const pastSlant = (corner: Corner): Convex => [
  SIDE_MIDDLE[corner],
  CORNER_AT[corner],
  SIDE_MIDDLE[turnedCorner(corner, 1)],
];

/** `line`, in the frame of the room `step` away, in one's own. */
const asFrom = ({ a, b }: Segment, [east, south]: Step): Segment => ({
  a: { u: a.u + east, v: a.v + south },
  b: { u: b.u + east, v: b.v + south },
});

/**
 * What the corners that slanted walls give to the metro's rooms do to its
 * ground: each is as high as the room that has it, on the bed for a tunnel's
 * and level for a station's, whose pits keep clear of its walls.
 */
export function givenCorners(
  rolled: RolledMaze,
  { slants }: Slanted,
): {
  /** What of the square of a room of the maze is a tunnel's floor: its slants are asked about only where a tunnel is beside it. */
  givenIn: (room: Room) => Convex[];
  /** Where, in the corners beside a tunnel's `room`, a station's floor ends over the bed, which is on the right. */
  edgesBy: (room: Room) => Segment[];
} {
  const isLow = lowIn(rolled);
  const { groundOf } = rolled;
  return {
    givenIn: (room) =>
      STEPS.some((step) => isLow(stepped(room, step)))
        ? slants
            .cutsOf(room)
            .filter(({ beyond }) => beyond !== null && isLow(beyond))
            .map(({ corner }) => pastSlant(corner))
        : [],
    edgesBy: (room) =>
      STEPS.flatMap((step) => {
        const cut = stepped(room, step);
        return slants.cutsOf(cut).flatMap(({ corner, beyond }) => {
          if (beyond === null) return [];
          const key = roomKey(room);
          const beside = roomsBeside(cut, corner);
          const own = beside.findIndex((one) => roomKey(one) === key);
          const other = beside[1 - own];
          if (own === -1 || !other || groundOf(other) !== 'station') return [];
          const isOurs = roomKey(beyond) === key;
          const line = convexSides(pastSlant(corner))[isOurs ? 1 - own : own];
          if (line === undefined) return [];
          const { a, b } = asFrom(line, step);
          return [isOurs ? { a, b } : { a: b, b: a }];
        });
      }),
  };
}
