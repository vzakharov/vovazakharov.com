import { memo } from '@/dice/shared/lib/memo';

import { roomsAcross } from '@/cube/shared/lib/room-shape';

import type { Cell } from '../../room';
import type { GridSquare } from './maze-bends';
import { CELL_LEVEL, CELL_SIDE, type Lens, type Lenses } from './maze-lens';

/**
 * A step across a floor as one number, so many rooms or cells east and south:
 * those of two steps in turn add up to theirs, less `HERE`. No region reaches
 * `HALF` rooms from where it is counted.
 */
const ROW = 8192;
const HALF = ROW / 2;

/** No step at all. */
export const HERE = HALF * ROW + HALF;
/** How much more the number of the room across a wall is than of the one that names it. */
export const BEYOND = { east: 1, south: ROW } as const;

export const packed = (east: number, south: number): number =>
  HERE + south * ROW + east;
export const eastOf = (spot: number): number => (spot % ROW) - HALF;
export const southOf = (spot: number): number => Math.floor(spot / ROW) - HALF;

/** East, west, south, north: the order a stranded room looks round in. */
export const STEPS_ROUND = [
  BEYOND.east,
  -BEYOND.east,
  BEYOND.south,
  -BEYOND.south,
] as const;

/** Where a room lands in its cell. */
const LIES = {
  /** By a border, away from the middle of any side. */
  plain: 1,
  /** Over a quarter of the cell from every side, so joined to its middle. */
  deep: 2,
  /** Within a quarter of the cell of one side, by the middle of that side. */
  east: 3,
  west: 4,
  south: 5,
  north: 6,
} as const;
/** A landing as one number: the step to its cell, and how it lies in there. */
const landed = (cell: number, lies: number): number => cell * 8 + lies;
const cellIn = (landing: number): number => Math.floor(landing / 8);
const liesIn = (landing: number): number => landing % 8;

/** A room's standing in the cell it lands in; 0 until asked for. */
const JOINED = 1;
const STRANDED = 2;

/**
 * The 16×16 rooms of a floor that a cell would hold, were nothing bent, and
 * what is known of each by its place in there, 0 where it is not: how it lands
 * and whose it is, as steps from the plot's own cell, and its home, the room
 * whose place the lens puts its middle in, as the step from the plot's first.
 */
export type Plot = GridSquare & {
  /** How many rooms the floor goes on west, north, and east and south of the plot's first. */
  before: readonly [west: number, north: number];
  after: readonly [east: number, south: number];
  lens: Lens;
  landings: Int32Array;
  homes: Int32Array;
  standings: Int8Array;
  owners: Int32Array;
  /** The plots about it, by the steps to them. */
  around: Map<number, Plot>;
};

const SHIFT = BigInt(CELL_LEVEL);
const WITHIN = CELL_SIDE - 1;

/** The north-west room of the plot at a place among them. */
export const cornerOf = ({ x, y }: Cell): Cell => ({
  x: x << SHIFT,
  y: y << SHIFT,
});

/** The plot `room` is in, by its place among them. */
export const plotCellOf = ({ x, y }: Cell): Cell => ({
  x: x >> SHIFT,
  y: y >> SHIFT,
});

/** The cell, plot or room `step` from `at`. */
export const cellBy = ({ x, y }: Cell, step: number): Cell => ({
  x: x + BigInt(eastOf(step)),
  y: y + BigInt(southOf(step)),
});

/** The room `spot` from `plot`'s first. */
export const roomBy = ({ at }: Plot, spot: number): Cell =>
  cellBy(cornerOf(at), spot);

/** The step to a room's plot from the plot the room is counted from. */
const plotStep = (spot: number): number =>
  packed(eastOf(spot) >> CELL_LEVEL, southOf(spot) >> CELL_LEVEL);
/** A room's place in its own plot. */
const placeInPlot = (spot: number): number =>
  (southOf(spot) & WITHIN) * CELL_SIDE + (eastOf(spot) & WITHIN);

/** The number, as counted from the plot `step` away, of the room that is `spot` as counted from here. */
const recounted = (spot: number, step: number): number =>
  spot - CELL_SIDE * (step - HERE);

/** Whether the room `spot` from the plot's first is one of the floor's. */
export const isOnFloor = ({ before, after }: Plot, spot: number): boolean => {
  const [east, south] = [eastOf(spot), southOf(spot)];
  return (
    east >= -before[0] &&
    south >= -before[1] &&
    east < after[0] &&
    south < after[1]
  );
};

/** Two cells side by side, as steps, the west or north one first. */
type Side = readonly [number, number];

const isSameSide = (a: Side | null, b: Side): boolean =>
  a !== null && a[0] === b[0] && a[1] === b[1];

/** The two cells whose shared side a room is by the middle of, null for one that is by none. */
function sideOf(landing: number): Side | null {
  const cell = cellIn(landing);
  const { east, south } = BEYOND;
  const lies = liesIn(landing);
  if (lies === LIES.east) return [cell, cell + east];
  if (lies === LIES.west) return [cell - east, cell];
  if (lies === LIES.south) return [cell, cell + south];
  if (lies === LIES.north) return [cell - south, cell];
  return null;
}

/** How a room lies in its cell, `east` and `south` of the cell's corner. */
function lyingAt(east: number, south: number): number {
  const quarter = CELL_SIDE / 4;
  const isMiddleEast = Math.abs(east - CELL_SIDE / 2) < quarter;
  const isMiddleSouth = Math.abs(south - CELL_SIDE / 2) < quarter;
  if (isMiddleEast && isMiddleSouth) return LIES.deep;
  if (isMiddleSouth && east > CELL_SIDE - quarter) return LIES.east;
  if (isMiddleSouth && east < quarter) return LIES.west;
  if (isMiddleEast && south > CELL_SIDE - quarter) return LIES.south;
  if (isMiddleEast && south < quarter) return LIES.north;
  return LIES.plain;
}

/** Whose room is whose. */
export type Owners = {
  plotAt: (n: number, cell: Cell) => Plot;
  /** Whose the room `spot` from `plot`'s first is, as the step from the plot's cell to its. */
  ownerBy: (plot: Plot, spot: number) => number;
  /** The room the middle of the plot's cell comes from, as its own plot and the step from that one's first. */
  heartOf: (plot: Plot) => { plot: Plot; spot: number };
  /** The home of the room `spot` from `plot`'s first, as the step from there too. */
  homeBy: (plot: Plot, spot: number) => number;
};

export function owners({ lensAt, lensed, unlensed }: Lenses): Owners {
  const plots = memo<Plot>(2 ** 12);

  const plotAt = (n: number, { x, y }: Cell): Plot =>
    plots(`${n}/${x}/${y}`, () => {
      const at = { x, y };
      const corner = cornerOf(at);
      const side = roomsAcross(n);
      return {
        n,
        at,
        before: [Number(corner.x), Number(corner.y)],
        after: [Number(side - corner.x), Number(side - corner.y)],
        lens: lensAt(n, at),
        landings: new Int32Array(CELL_SIDE * CELL_SIDE),
        homes: new Int32Array(CELL_SIDE * CELL_SIDE),
        standings: new Int8Array(CELL_SIDE * CELL_SIDE),
        owners: new Int32Array(CELL_SIDE * CELL_SIDE),
        around: new Map(),
      };
    });

  /** The plot `step` from `plot`. */
  function plotBy(plot: Plot, step: number): Plot {
    if (step === HERE) return plot;
    const known = plot.around.get(step);
    if (known !== undefined) return known;
    const found = plotAt(plot.n, cellBy(plot.at, step));
    plot.around.set(step, found);
    return found;
  }

  /** `own`, with the room at `place` in it put through the lens. */
  function seenThrough(own: Plot, place: number): Plot {
    const { lens, landings, homes } = own;
    if (landings[place] !== 0) return own;
    const [east, south] = lensed(lens, [
      (place % CELL_SIDE) + 0.5,
      Math.floor(place / CELL_SIDE) + 0.5,
    ]);
    const [x, y] = [
      Math.floor(east / CELL_SIDE),
      Math.floor(south / CELL_SIDE),
    ];
    landings[place] = landed(
      packed(x, y),
      lyingAt(east - CELL_SIDE * x, south - CELL_SIDE * y),
    );
    homes[place] = packed(Math.floor(east), Math.floor(south));
    return own;
  }

  /** Where the lens puts a room: the step from `plot`'s cell to that one's, and how it lies in it. */
  function landing(plot: Plot, spot: number): number {
    const step = plotStep(spot);
    const place = placeInPlot(spot);
    const { landings } = seenThrough(plotBy(plot, step), place);
    return (landings[place] ?? 0) + 8 * (step - HERE);
  }

  function homeBy(plot: Plot, spot: number): number {
    const step = plotStep(spot);
    const place = placeInPlot(spot);
    const { homes } = seenThrough(plotBy(plot, step), place);
    return (homes[place] ?? 0) + CELL_SIDE * (step - HERE);
  }

  /**
   * Whether a room is joined to the middle of the cell it lands in by rooms of
   * that cell alone, which a room deep in one always is; one that is not, the
   * lens left stranded. What one search finds holds for all it went by.
   */
  function isJoined(plot: Plot, spot: number): boolean {
    const own = landing(plot, spot);
    if (liesIn(own) === LIES.deep) return true;
    const standingOf = (at: number): number =>
      plotBy(plot, plotStep(at)).standings[placeInPlot(at)] ?? 0;
    const known = standingOf(spot);
    if (known !== 0) return known === JOINED;
    const seen = new Set([spot]);
    const isFound = (): boolean => {
      for (const from of seen) {
        for (const step of STEPS_ROUND) {
          const to = from + step;
          if (seen.has(to) || !isOnFloor(plot, to)) continue;
          const there = landing(plot, to);
          if (cellIn(there) !== cellIn(own)) continue;
          if (liesIn(there) === LIES.deep || standingOf(to) === JOINED) {
            return true;
          }
          seen.add(to);
        }
      }
      return false;
    };
    const standing = isFound() ? JOINED : STRANDED;
    for (const at of seen) {
      plotBy(plot, plotStep(at)).standings[placeInPlot(at)] = standing;
    }
    return standing === JOINED;
  }

  /**
   * The room beside `spot` that is the first step of the shortest way to one
   * where `isGoal`, through rooms where `isOpen`; null where there is no way.
   */
  function towards(
    plot: Plot,
    spot: number,
    isOpen: (spot: number) => boolean,
    isGoal: (spot: number) => boolean,
  ): number | null {
    const beside = (from: number): number[] =>
      STEPS_ROUND.map((step) => from + step).filter((to) =>
        isOnFloor(plot, to),
      );
    let best: { far: number; by: number } | null = null;
    for (const by of beside(spot)) {
      const seen = new Set([by]);
      let ring = [by];
      for (let far = 0; ring.length > 0; far += 1) {
        if (best !== null && far >= best.far) break;
        if (ring.some((at) => isGoal(at))) {
          best = { far, by };
          break;
        }
        const next = ring
          .filter((at) => isOpen(at))
          .flatMap((at) => beside(at));
        ring = [...new Set(next)].filter((to) => !seen.has(to));
        for (const to of ring) seen.add(to);
      }
    }
    return best?.by ?? null;
  }

  /**
   * Whose a room is: its cell's, or, when stranded, that of the nearest room
   * that is not, so stranded rooms join it in one piece. By the middle of a side
   * only the two cells that share it count, so that the line between their
   * middles is theirs from end to end.
   */
  function settled(plot: Plot, spot: number): number {
    const own = landing(plot, spot);
    if (isJoined(plot, spot)) return cellIn(own);
    const side = sideOf(own);
    const next =
      (side === null
        ? null
        : towards(
            plot,
            spot,
            (at) =>
              !isJoined(plot, at) &&
              isSameSide(sideOf(landing(plot, at)), side),
            (at) =>
              isJoined(plot, at) && side.includes(cellIn(landing(plot, at))),
          )) ??
      towards(
        plot,
        spot,
        () => true,
        (at) => isJoined(plot, at),
      );
    if (next === null) {
      const { x, y } = roomBy(plot, spot);
      throw new Error(`Room (${x}, ${y}) of floor ${plot.n} is nobody's`);
    }
    return ownerBy(plot, next);
  }

  function ownerBy(plot: Plot, spot: number): number {
    const step = plotStep(spot);
    const own = plotBy(plot, step);
    const place = placeInPlot(spot);
    if (own.owners[place] === 0) {
      own.owners[place] = settled(own, recounted(spot, step));
    }
    return (own.owners[place] ?? 0) + step - HERE;
  }

  function heartOf(plot: Plot): { plot: Plot; spot: number } {
    const [east, south] = unlensed(plot.lens, [CELL_SIDE / 2, CELL_SIDE / 2]);
    const spot = packed(Math.floor(east), Math.floor(south));
    if (!isOnFloor(plot, spot) || cellIn(landing(plot, spot)) !== HERE) {
      const { x, y } = plot.at;
      throw new Error(`Cell (${x}, ${y}) of floor ${plot.n} has no middle`);
    }
    const step = plotStep(spot);
    return { plot: plotBy(plot, step), spot: recounted(spot, step) };
  }

  return { plotAt, ownerBy, heartOf, homeBy };
}
