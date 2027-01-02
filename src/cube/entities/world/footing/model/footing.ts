import { memo } from '@/dice/shared/lib/memo';

import { type Sides, sidesBy } from '@/cube/shared/lib/sides';

import { middleOfSpan, type Span } from '../../line';
import type { RolledMaze } from '../../maze';
import { STEPS_DOWN } from '../../metro';
import { type InRoom, type Room, roomKey, STEPS } from '../../room';
import {
  type Corner,
  CORNER_AT,
  cornerPoint,
  CORNERS,
  doorSides,
  type Laid,
  mazeDoored,
  opens,
  roomAround,
  turnedCorner,
} from '../../wall';
import {
  type Mark,
  marksBy,
  PIT_HALF,
  type Shaped,
  stripAlong,
  TRACK,
} from './brink';
import {
  type Convex,
  convexSides,
  holdsSpot,
  isInReach,
  lineIn,
  linesOutside,
  type Segment,
  shared,
  WHOLE_ROOM,
  without,
} from './convex';
import {
  BED,
  type Flight,
  flightsBehind,
  heightOn,
  railsOf,
  shapeOf,
} from './flight';
import { givenCorners } from './given';
import { platformEnds } from './up';

/**
 * What there is to stand on in a room: a floor at the floor's own level, a bed
 * a metre under it, or some of each, and the steps between them.
 */
export type Footing = {
  /** What of the room is at its floor's own level. */
  raised: readonly Convex[];
  /** What of it is down on the bed. */
  sunk: readonly Convex[];
  /** What of its square is on the bed as another room's floor: a corner past a slanted wall, given to a tunnel beside it. */
  given: readonly Convex[];
  /**
   * Where what is raised ends over the bed, in this room, at its side or in a
   * corner past a slanted wall beside it: each has the bed on its right.
   */
  edges: readonly Segment[];
  /** The edges but where steps go up to them: what is in the way of one who stands below. */
  ledges: readonly Segment[];
  /** What of what is raised is laid along a platform's edge. */
  marks: readonly Mark[];
  flights: readonly Flight[];
  /** The lines the flights' rails are over and the columns stand on, in everyone's way. */
  rails: readonly Segment[];
  /** The stretches of track whose middles are in the room, so that each is one room's. */
  laid: readonly Span[];
  /** Where in it a foot on the bed comes down on a track's sleepers, a strip to each track. */
  sleepers: readonly Convex[];
  /**
   * Which of its corners have no column, corner `c` being between side `c` and
   * the one after it: no wall ends there, and it would stand on the bed, or
   * over its edge.
   */
  clear: Sides;
};

/** A floor whose rooms say what there is to stand on in them. */
export type WithFooting = { footingOf: (room: Room) => Footing };

/** A floor as a body finds it: its walls and doors, and what there is to stand on between them. */
export type Built = Laid & WithFooting;

/** A room with one level floor. */
export const LEVEL_FLOOR: Footing = {
  raised: [WHOLE_ROOM],
  sunk: [],
  given: [],
  edges: [],
  ledges: [],
  marks: [],
  flights: [],
  rails: [],
  laid: [],
  sleepers: [],
  clear: [false, false, false, false],
};

/** Whether all of a room's own floor is at one level: a corner that is `given` is not its. */
export const isLevel = ({ sunk }: Footing): boolean => sunk.length === 0;

/** Whether a room is level, and all of its floor laid alike. */
export const isPlain = (footing: Footing): boolean =>
  isLevel(footing) && footing.marks.length === 0;

/** Whether nothing of a room but its steps is at its floor's own level. */
export const isSunk = ({ raised }: Footing): boolean => raised.length === 0;

/** How high one stands at `at`, from the floor's own level. */
export function heightAt(
  { flights, sunk, given }: Footing,
  at: InRoom,
): number {
  for (const flight of flights) {
    const height = heightOn(flight, at);
    if (height !== null) return height;
  }
  const isIn = (shapes: readonly Convex[]): boolean =>
    shapes.some((shape) => holdsSpot(shape, at));
  return isIn(sunk) || isIn(given) ? BED : 0;
}

/** A stretch of a pit: its shape, and which of its sides a platform is by. */
type Strip = Shaped & { banks: readonly Segment[] };

/** The stretch of a pit about `span`, in the frame of `room`. */
function stripAbout(span: Span, room: Room): Strip {
  const { ends } = span;
  const shape = stripAlong(span, room, [-PIT_HALF, PIT_HALF]);
  const isBank = [true, ends[1], true, ends[0]];
  return {
    shape,
    banks: convexSides(shape).filter((_, nth) => isBank[nth] === true),
  };
}

/** How far from a pit a column keeps, in room sides: past the strip along its edge. */
const COLUMN_CLEAR = 0.22;
/** How far from its middle a station's column is solid. */
const COLUMN_SOLID = 0.045;

/** What of the columns in a room's corners is in the way, but in those that are `clear` of one. */
const columnsIn = (clear: Sides): Segment[] =>
  CORNERS.filter((corner) => !clear[corner]).flatMap((corner) => {
    const { u, v } = CORNER_AT[corner];
    const by = COLUMN_SOLID;
    return [
      { a: { u: u - by, v }, b: { u: u + by, v } },
      { a: { u, v: v - by }, b: { u, v: v + by } },
    ];
  });

/** What there is to stand on in every room of a maze whose walls are `walls`. */
export function footings(
  rolled: RolledMaze,
  walls: Laid,
): (room: Room) => Footing {
  const { groundOf, spansBy } = rolled;
  const { givenIn, edgesBy } = givenCorners(rolled, walls);
  const kept = memo<Footing>(2 ** 11);
  const behindIn = (room: Room): Flight[] =>
    flightsBehind(doorSides(walls, room));

  const stripsBy = (room: Room): Strip[] =>
    spansBy(room)
      .map((span) => stripAbout(span, room))
      .filter(({ shape }) => isInReach(shape));

  const { bordersOf, flightsUp } = platformEnds(rolled, walls, (room) => ({
    pits: stripsBy(room),
    behind: behindIn(room),
  }));

  const laidIn = (room: Room): Span[] =>
    spansBy(room).filter((span) => {
      const [x, y] = middleOfSpan(span);
      return (
        Math.floor(x) === Number(room.x) && Math.floor(y) === Number(room.y)
      );
    });

  const sleepersIn = (room: Room): Convex[] =>
    spansBy(room)
      .flatMap((span) =>
        [-TRACK.off, TRACK.off].map((middle) =>
          stripAlong(span, room, [middle - TRACK.half, middle + TRACK.half]),
        ),
      )
      .filter((strip) => isInReach(strip));

  /** As `Footing` has it, each of the four rooms about a corner giving the one answer. */
  function clearCorners(room: Room): Sides {
    const reach = PIT_HALF + COLUMN_CLEAR;
    const pits = spansBy(room).map((span) =>
      stripAlong(span, room, [-reach, reach]),
    );
    const around = (corner: Corner) =>
      CORNERS.map((quarters) => {
        const own = turnedCorner(corner, quarters);
        return { own, one: roomAround(cornerPoint(room, corner), own) };
      });
    return sidesBy((corner) => {
      const rooms = around(corner);
      const isOpen = rooms.every(({ own, one }) =>
        opens(walls, one, STEPS[own]),
      );
      return (
        isOpen &&
        (rooms.some(({ one }) => groundOf(one) !== 'station') ||
          pits.some((pit) => holdsSpot(pit, CORNER_AT[corner])))
      );
    });
  }

  /** A room of the maze that has `given` a tunnel its corner. */
  function giving(given: readonly Convex[]): Footing {
    let raised = [...LEVEL_FLOOR.raised];
    for (const shape of given) raised = without(raised, shape);
    return { ...LEVEL_FLOOR, raised, given };
  }

  /** A station's room: level, but for the pit of a track that runs through it. */
  function station(room: Room): Footing {
    const strips = stripsBy(room);
    const clear = clearCorners(room);
    const isBare = sidesBy((corner) =>
      walls.slants.isBare(cornerPoint(room, corner)),
    );
    const shapes = strips.map(({ shape }) => shape);
    const level: Footing = {
      ...LEVEL_FLOOR,
      marks: marksBy(spansBy(room), shapes, room),
      rails: columnsIn(sidesBy((corner) => clear[corner] || isBare[corner])),
      clear,
    };
    if (strips.length === 0) return level;
    const edges = strips.flatMap(({ shape, banks }) =>
      linesOutside(
        banks.flatMap((bank) => lineIn(bank, WHOLE_ROOM) ?? []),
        shapes.filter((other) => other !== shape),
      ),
    );
    let raised = [...LEVEL_FLOOR.raised];
    for (const shape of shapes) raised = without(raised, shape);
    return {
      ...level,
      raised,
      sunk: shapes
        .map((shape) => shared(WHOLE_ROOM, shape))
        .filter((shape) => shape !== null),
      edges,
      ledges: edges,
      laid: laidIn(room),
      sleepers: sleepersIn(room),
    };
  }

  /** A tunnel's room: all on the bed, but for the steps in it. */
  function tunnel(room: Room): Footing {
    const up = flightsUp(room);
    const edges = [
      ...bordersOf(room).flatMap(({ lines }) => lines),
      ...edgesBy(room),
    ];
    const flights = [...behindIn(room), ...up];
    return {
      raised: [],
      sunk: [WHOLE_ROOM],
      given: [],
      edges,
      ledges: linesOutside(
        edges,
        up.map((flight) => shapeOf(flight, STEPS_DOWN.clear / 100)),
      ),
      marks: [],
      flights,
      rails: flights.flatMap((flight) => railsOf(flight)),
      laid: laidIn(room),
      sleepers: sleepersIn(room),
      clear: clearCorners(room),
    };
  }

  return (room) => {
    const ground = groundOf(room);
    if (ground === 'maze') {
      const given = givenIn(room);
      return given.length === 0 ? LEVEL_FLOOR : giving(given);
    }
    return kept(roomKey(room), () =>
      ground === 'station' ? station(room) : tunnel(room),
    );
  };
}

/** The walls of a maze, its doors, and what there is to stand on in its rooms. */
export function mazeBuilt(rolled: RolledMaze): Built {
  const walls = mazeDoored(rolled);
  return { ...walls, footingOf: footings(rolled, walls) };
}
