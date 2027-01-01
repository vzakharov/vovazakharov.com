import { memo } from '@/dice/shared/lib/memo';

import { type Sides, sidesBy } from '@/cube/shared/lib/sides';

import type { Span } from '../../line';
import type { RolledMaze } from '../../maze';
import {
  type InRoom,
  type Room,
  roomKey,
  type Step,
  stepped,
  STEPS,
} from '../../room';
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
import { type Mark, marksBy, PIT_HALF, type Shaped, stripAlong } from './brink';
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
  fromSide,
  heightOn,
  offSide,
  railsOf,
  shapeOf,
  STEPS_DOWN,
} from './flight';

/**
 * What there is to stand on in a room: a floor at the floor's own level, a bed
 * a metre under it, or some of each, and the steps between them.
 */
export type Footing = {
  /** What of the room is at its floor's own level. */
  raised: readonly Convex[];
  /** What of it is down on the bed. */
  sunk: readonly Convex[];
  /**
   * Where what is raised ends over the bed, in this room or at its side: each
   * has the bed on its right.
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
  edges: [],
  ledges: [],
  marks: [],
  flights: [],
  rails: [],
  laid: [],
  clear: [false, false, false, false],
};

export const isLevel = ({ sunk }: Footing): boolean => sunk.length === 0;

/** Whether a room is level, and all of its floor laid alike. */
export const isPlain = (footing: Footing): boolean =>
  isLevel(footing) && footing.marks.length === 0;

/** Whether nothing of a room but its steps is at its floor's own level. */
export const isSunk = ({ raised }: Footing): boolean => raised.length === 0;

/** How high one stands at `at`, from the floor's own level. */
export function heightAt({ flights, sunk }: Footing, at: InRoom): number {
  for (const flight of flights) {
    const height = heightOn(flight, at);
    if (height !== null) return height;
  }
  return sunk.some((shape) => holdsSpot(shape, at)) ? BED : 0;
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

/** What of the columns in a room's corners is in the way, but where they are `clear`. */
const columnsIn = (clear: Sides): Segment[] =>
  CORNERS.filter((corner) => !clear[corner]).flatMap((corner) => {
    const { u, v } = CORNER_AT[corner];
    const by = COLUMN_SOLID;
    return [
      { a: { u: u - by, v }, b: { u: u + by, v } },
      { a: { u, v: v - by }, b: { u, v: v + by } },
    ];
  });

/** The side of `WHOLE_ROOM` across each of `STEPS`. */
const SIDE_ACROSS = [1, 2, 3, 0] as const;

const middleOf = (shape: Convex): InRoom => ({
  u: shape.reduce((sum, { u }) => sum + u, 0) / shape.length,
  v: shape.reduce((sum, { v }) => sum + v, 0) / shape.length,
});

/** The steps up to the platform `borders` are the ends of, one to a side a pit goes over, clear of the other `flights`. */
function flightsUp(
  borders: ReadonlyArray<{ side: Corner; lines: readonly Segment[] }>,
  strips: readonly Strip[],
  flights: readonly Flight[],
): Flight[] {
  const { clear, wide } = STEPS_DOWN;
  const taken = flights.map((flight) => shapeOf(flight, clear / 2));
  const middles = strips.map(({ shape }) => middleOf(shape));
  const fromPits = (at: InRoom): number =>
    Math.min(...middles.map(({ u, v }) => (u - at.u) ** 2 + (v - at.v) ** 2));
  return borders.flatMap(({ side, lines }): Flight[] => {
    const places = lines.flatMap(({ a, b }) => {
      const ons = [fromSide(side, a)[0], fromSide(side, b)[0]];
      const start = Math.max(Math.min(...ons), clear);
      const end = Math.min(Math.max(...ons), 1 - clear);
      return end - start < wide ? [] : [start, end - wide];
    });
    const [best] = places
      .map((at): Flight => ({ side, at, landing: 0, isShared: false }))
      .filter((flight) => {
        const shape = shapeOf(flight);
        return taken.every((other) => shared(shape, other) === null);
      })
      .map((flight) => ({
        flight,
        far: fromPits(offSide(side, flight.at + wide / 2, 0)),
      }))
      .toSorted((a, b) => b.far - a.far);
    return best === undefined ? [] : [best.flight];
  });
}

/** What there is to stand on in every room of a maze whose walls are `walls`. */
export function footings(
  { groundOf, spansBy }: RolledMaze,
  walls: Laid,
): (room: Room) => Footing {
  const kept = memo<Footing>(2 ** 11);

  const stripsBy = (room: Room): Strip[] =>
    spansBy(room)
      .map((span) => stripAbout(span, room))
      .filter(({ shape }) => isInReach(shape));

  const laidIn = (room: Room): Span[] =>
    spansBy(room).filter(({ from, to }) => {
      const [x, y] = [0, 1].map((axis) =>
        Math.floor(((from.at[axis] ?? 0) + (to.at[axis] ?? 0)) / 2),
      );
      return x === Number(room.x) && y === Number(room.y);
    });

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

  /** A station's room: level, but for the pit of a track that runs through it. */
  function station(room: Room): Footing {
    const strips = stripsBy(room);
    const clear = clearCorners(room);
    const shapes = strips.map(({ shape }) => shape);
    const level: Footing = {
      ...LEVEL_FLOOR,
      marks: marksBy(spansBy(room), shapes, room),
      rails: columnsIn(clear),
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
    };
  }

  /** A tunnel's room: all on the bed, but for the steps in it. */
  function tunnel(room: Room): Footing {
    const strips = stripsBy(room);
    const shapes = strips.map(({ shape }) => shape);
    const isByStation = (step: Step): boolean =>
      opens(walls, room, step) && groundOf(stepped(room, step)) === 'station';
    const sides = convexSides(WHOLE_ROOM);
    const borders = ([0, 1, 2, 3] as const).flatMap((side) => {
      const line = sides[SIDE_ACROSS[side]];
      if (line === undefined || !isByStation(STEPS[side])) return [];
      const lines = linesOutside([line], shapes);
      return [{ side, lines, isWhole: lines[0] === line }];
    });
    const behind = flightsBehind(doorSides(walls, room));
    const up = flightsUp(
      borders.filter(({ isWhole }) => !isWhole),
      strips,
      behind,
    );
    const edges = borders.flatMap(({ lines }) => lines);
    const flights = [...behind, ...up];
    return {
      raised: [],
      sunk: [WHOLE_ROOM],
      edges,
      ledges: linesOutside(
        edges,
        up.map((flight) => shapeOf(flight, STEPS_DOWN.clear / 100)),
      ),
      marks: [],
      flights,
      rails: flights.flatMap((flight) => railsOf(flight)),
      laid: laidIn(room),
      clear: clearCorners(room),
    };
  }

  return (room) => {
    const ground = groundOf(room);
    if (ground === 'maze') return LEVEL_FLOOR;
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
