import { middleOfSpan, squaredBetween } from '../../line';
import type { RolledMaze } from '../../maze';
import { STEPS_DOWN } from '../../metro';
import { type Room, stepped, STEPS } from '../../room';
import {
  type Corner,
  CORNERS,
  type Laid,
  opens,
  turnedCorner,
} from '../../wall';
import type { Shaped } from './brink';
import {
  convexSides,
  linesOutside,
  type Segment,
  shared,
  WHOLE_ROOM,
} from './convex';
import {
  type BySide,
  type Flight,
  fromSide,
  lowIn,
  offSide,
  patchBy,
  shapeOf,
} from './flight';

/** A side a tunnel's room has a station past: where the platform there ends over the bed, and whether that is all of it. */
type Border = BySide & { lines: readonly Segment[]; isWhole: boolean };

/** What steps in a room of a tunnel keep clear of: the pits that go through it, and the flights behind its doors. */
type Taken = { pits: readonly Shaped[]; behind: readonly Flight[] };

/** The side of `WHOLE_ROOM` across each of `STEPS`. */
const SIDE_ACROSS = [1, 2, 3, 0] as const;

/** Where the platforms of a station end in the tunnels' rooms by it, and the steps up to them. */
export function platformEnds(
  rolled: RolledMaze,
  walls: Laid,
  takenBy: (room: Room) => Taken,
): {
  bordersOf: (room: Room) => Border[];
  /**
   * One flight to an end of a platform: in the room the pit beside it goes
   * into, or, where that has no room for one, in the first along the end that
   * has.
   */
  flightsUp: (room: Room) => Flight[];
} {
  const isLow = lowIn(rolled);
  const isStation = (room: Room): boolean =>
    rolled.groundOf(room) === 'station';

  function borderOn(room: Room, side: Corner): Border | null {
    const line = convexSides(WHOLE_ROOM)[SIDE_ACROSS[side]];
    const step = STEPS[side];
    if (
      line === undefined ||
      !isLow(room) ||
      !opens(walls, room, step) ||
      !isStation(stepped(room, step))
    ) {
      return null;
    }
    const pits = takenBy(room).pits.map(({ shape }) => shape);
    const lines = linesOutside([line], pits);
    return { side, lines, isWhole: lines[0] === line };
  }

  /** Where the end of a platform over `side` of `room` goes on past the end of it towards the side `on`, straight or round a corner. */
  function goneOn(
    room: Room,
    side: Corner,
    on: Corner,
  ): BySide & { room: Room } {
    const beside = stepped(room, STEPS[on]);
    if (isStation(beside)) return { room, side: on };
    const across = stepped(beside, STEPS[side]);
    return isStation(across)
      ? { room: beside, side }
      : { room: across, side: turnedCorner(on, 2) };
  }

  /** Whether from the platform's end over `side` of `room` on, the `quarter` way along it, there is no room for steps as far as the pit that cuts it. */
  function isShort(
    { room, side }: BySide & { room: Room },
    quarter: 1 | -1,
  ): boolean {
    const border = borderOn(room, side);
    if (border === null || flightOver(room, border).length > 0) return false;
    return !border.isWhole || isShortPast(room, side, quarter);
  }

  /** The same of what goes on from there. */
  function isShortPast(room: Room, side: Corner, quarter: 1 | -1): boolean {
    return isShort(goneOn(room, side, turnedCorner(side, quarter)), quarter);
  }

  /** The steps up over a border of `room`, as far from the tracks as there is room for them and for who comes up; none where there is not. */
  function flightOver(room: Room, { side, lines }: Border): Flight[] {
    const { clear, wide, landing } = STEPS_DOWN;
    const taken = takenBy(room).behind.map((one) => shapeOf(one, clear / 2));
    const { pits } = takenBy(stepped(room, STEPS[side]));
    const isLandedOn = ({ at }: Flight): boolean => {
      const top = patchBy(turnedCorner(side, 2), [at, at + wide], [0, landing]);
      return pits.every(({ shape }) => shared(top, shape) === null);
    };
    const middles = rolled.spansBy(room).map((span) => middleOfSpan(span));
    const fromTracks = ({ at }: Flight): number => {
      const { u, v } = offSide(side, at + wide / 2, 0);
      const [x, y] = [Number(room.x) + u, Number(room.y) + v];
      return Math.min(...middles.map((spot) => squaredBetween(spot, [x, y])));
    };
    const places = lines.flatMap(({ a, b }) => {
      const ons = [fromSide(side, a)[0], fromSide(side, b)[0]];
      const start = Math.max(Math.min(...ons), clear);
      const end = Math.min(Math.max(...ons), 1 - clear);
      return end - start < wide ? [] : [start, end - wide];
    });
    return places
      .map((at): Flight => ({ side, at, landing: 0, isShared: false }))
      .filter((flight) => {
        const shape = shapeOf(flight);
        return (
          isLandedOn(flight) &&
          taken.every((other) => shared(shape, other) === null)
        );
      })
      .toSorted((a, b) => fromTracks(b) - fromTracks(a))
      .slice(0, 1);
  }

  const bordersOf = (room: Room): Border[] =>
    CORNERS.flatMap((side) => borderOn(room, side) ?? []);

  return {
    bordersOf,
    flightsUp: (room) =>
      bordersOf(room)
        .filter(
          ({ side, isWhole }) =>
            !isWhole ||
            ([1, -1] as const).some((quarter) =>
              isShortPast(room, side, quarter),
            ),
        )
        .flatMap((border) => flightOver(room, border)),
  };
}
