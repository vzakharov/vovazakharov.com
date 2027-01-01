import { memo } from '@/dice/shared/lib/memo';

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
import { type Corner, doorSides, type Laid, opens } from '../../wall';
import {
  type Convex,
  holdsSpot,
  lineIn,
  linesOutside,
  type Segment,
  shared,
  sidesOf,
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

/** How far from the middle of its tunnel's tracks the edge of a platform is. */
export const PIT_HALF = 0.69;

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
  flights: readonly Flight[];
  /** The lines the flights' rails are over, in everyone's way. */
  rails: readonly Segment[];
};

/** A room with one level floor. */
export const LEVEL_FLOOR: Footing = {
  raised: [WHOLE_ROOM],
  sunk: [],
  edges: [],
  ledges: [],
  flights: [],
  rails: [],
};

export const isLevel = ({ sunk }: Footing): boolean => sunk.length === 0;

/** How high one stands at `at`, from the floor's own level. */
export function heightAt({ flights, sunk }: Footing, at: InRoom): number {
  for (const flight of flights) {
    const height = heightOn(flight, at);
    if (height !== null) return height;
  }
  return sunk.some((shape) => holdsSpot(shape, at)) ? BED : 0;
}

/** A stretch of a pit: its shape, and which of its sides a platform is by. */
type Strip = { shape: Convex; banks: readonly Segment[] };

/** The stretch of a pit about `span`, in the frame of `room`. */
function stripAbout({ from, to, ends }: Span, { x, y }: Room): Strip {
  const [west, north] = [Number(x), Number(y)];
  const beside = ({ at, way }: Span['from'], off: number): InRoom => ({
    u: at[0] - west - way[1] * off,
    v: at[1] - north + way[0] * off,
  });
  const shape = [
    beside(from, -PIT_HALF),
    beside(to, -PIT_HALF),
    beside(to, PIT_HALF),
    beside(from, PIT_HALF),
  ];
  const isBank = [true, ends[1], true, ends[0]];
  return {
    shape,
    banks: sidesOf(shape).filter((_, nth) => isBank[nth] === true),
  };
}

/** Whether any of `shape` may be in its room, or on a side of it. */
const isBy = (shape: Convex): boolean =>
  (['u', 'v'] as const).every(
    (axis) =>
      shape.some((corner) => corner[axis] > 0) &&
      shape.some((corner) => corner[axis] < 1),
  );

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
      .map((from): Flight => ({ side, from, landing: 0, isShared: false }))
      .filter((flight) => {
        const shape = shapeOf(flight);
        return taken.every((other) => shared(shape, other) === null);
      })
      .map((flight) => ({
        flight,
        far: fromPits(offSide(side, flight.from + wide / 2, 0)),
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
      .filter(({ shape }) => isBy(shape));

  /** A station's room: level, but for the pit of a track that runs through it. */
  function station(room: Room): Footing {
    const strips = stripsBy(room);
    if (strips.length === 0) return LEVEL_FLOOR;
    const shapes = strips.map(({ shape }) => shape);
    const edges = strips.flatMap(({ shape, banks }) =>
      linesOutside(
        banks.flatMap((bank) => lineIn(bank, WHOLE_ROOM) ?? []),
        shapes.filter((other) => other !== shape),
      ),
    );
    let raised = [...LEVEL_FLOOR.raised];
    for (const shape of shapes) raised = without(raised, shape);
    return {
      ...LEVEL_FLOOR,
      raised,
      sunk: shapes
        .map((shape) => shared(WHOLE_ROOM, shape))
        .filter((shape) => shape !== null),
      edges,
      ledges: edges,
    };
  }

  /** A tunnel's room: all on the bed, but for the steps in it. */
  function tunnel(room: Room): Footing {
    const strips = stripsBy(room);
    const shapes = strips.map(({ shape }) => shape);
    const isByStation = (step: Step): boolean =>
      opens(walls, room, step) && groundOf(stepped(room, step)) === 'station';
    const sides = sidesOf(WHOLE_ROOM);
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
      flights,
      rails: flights.flatMap((flight) => railsOf(flight)),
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
