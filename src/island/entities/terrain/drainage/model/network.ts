import { course, courseSteps, curved, riverWidth, worldBends } from './course';
import type { Drainage } from './drainage';
import { cellAt, cellCount, cellEdge, neighbours } from './drainage-grid';
import { lakes, reaches } from './reaches';

/** How many numbers a station holds: its direction, its water and its flow. */
export const STATION = 5;

/**
 * A world's rivers as the land's height reads them, all in typed arrays so a
 * worker is handed the whole of it at once.
 *
 * `stations` holds `STATION` numbers per point of a river's course: its unit
 * direction, the height its water stands at there, metres, and the flow it
 * carries, cubic metres a second, rising from nothing at a river's head to
 * its whole discharge by `full`. A segment joins a station to the next, and
 * is named by the first's index. `reach` is how far from a segment the land
 * can be shaped by it, metres: a point's segments within that are all among
 * `segments[starts[k] … starts[k + 1])`, `k` being where the point's cell at
 * `gridLevel` stands in the sorted `cells`, and a point whose cell is not there
 * has none. `lakeCells`, sorted, are the cells under a lake, `lakeShores`
 * the height each one's water stands at and `lakeGrounds` the ground under
 * it. `rimCells`, sorted, are the cells around a lake whose ground stands
 * over its shore, so its water may reach into them before the ground
 * climbs out of it, `rimShores` that shore: a cell around a lake whose ground
 * lies at or under the shore, its outlet among them, drains away from it.
 */
export type RiverNetwork = {
  readonly gridLevel: number;
  readonly reach: number;
  readonly full: number;
  readonly stations: Float64Array;
  readonly cells: Int32Array;
  readonly starts: Int32Array;
  readonly segments: Int32Array;
  readonly lakeCells: Int32Array;
  readonly lakeShores: Float32Array;
  readonly lakeGrounds: Float32Array;
  readonly rimCells: Int32Array;
  readonly rimShores: Float32Array;
};

/** How far a river's bed lies under its water where it carries `flow` m³/s, metres. */
export const channelDepth = (flow: number): number => 0.3 * flow ** 0.4;

/** How far a river carrying `flow` m³/s has cut its valley into the land, metres. */
export const valleyDepth = (flow: number): number => 8 * flow ** 0.3;

/** A valley never cuts deeper than this share of its land's height over the sea. */
const DEEPEST_SHARE = 0.7;
/** A segment shapes the land this far out at most: metres, and cell edges. */
const REACH_METRES = 3000;
const REACH_EDGES = 0.3;
/** A river's course has its corners cut once more for each of these widths it reaches, metres. */
const WIDE = [60, 200] as const;
/** A river carries its whole discharge once that is this many times the least a river has. */
const FULL = 3;

const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

/**
 * The rivers of `drainage`, at grid `level`, that carry `least` cubic metres
 * a second or more, bent as world `world` bends them. A river's water stands
 * a valley's depth under the filled ground of the cells it crosses, and at
 * sea level in the sea.
 */
export function riverNetwork(
  drainage: Drainage,
  level: number,
  world: string,
  least: number,
): RiverNetwork {
  const { surface, discharge, ground } = drainage;
  const bends = worldBends(world);
  const full = FULL * least;
  const flowing = (cell: number) => {
    const all = discharge[cell] ?? 0;
    return all * smooth((all - least) / (full - least));
  };
  const water = (cell: number) => {
    const filled = Math.max(0, surface[cell] ?? 0);
    return Math.max(
      filled - valleyDepth(flowing(cell)),
      (1 - DEEPEST_SHARE) * filled,
    );
  };

  const stations: number[] = [];
  /** Per cell, where its segments are held in `listed`, or −1. */
  const slots = new Int32Array(cellCount(level)).fill(-1);
  const listed: number[][] = [];
  const indexed: number[] = [];
  const ring = new Int32Array(8);
  const list = (cell: number, segment: number) => {
    const slot = slots[cell] ?? -1;
    const held = listed[slot];
    if (held === undefined) {
      slots[cell] = listed.length;
      listed.push([segment]);
      indexed.push(cell);
    } else if (held.at(-1) !== segment) held.push(segment);
  };
  /** Lists `segment` in `cell` and in every cell around it. */
  const listAround = (cell: number, segment: number) => {
    list(cell, segment);
    const count = neighbours(level, cell, ring);
    for (let n = 0; n < count; n += 1) list(ring[n] ?? 0, segment);
  };
  for (const reach of reaches(drainage, least)) {
    const { cells } = reach;
    const width = riverWidth(reach.discharge);
    const rounds = 1 + WIDE.filter((from) => width >= from).length;
    const { points, steps } = curved(
      course(level, reach, bends, rounds),
      courseSteps(cells.length, rounds),
    );
    const first = stations.length / STATION;
    for (const [k, p] of points.entries()) {
      const step = steps[k] ?? 0;
      const from = Math.min(cells.length - 2, Math.floor(step));
      const t = step - from;
      const a = cells[from] ?? 0;
      const b = cells[from + 1] ?? 0;
      // The last cell is another river's, the sea's or a lake's: the reach
      // keeps the flow it arrives with.
      const fed = from + 1 < cells.length - 1 ? b : a;
      stations.push(
        p[0],
        p[1],
        p[2],
        water(a) + (water(b) - water(a)) * t,
        flowing(a) + (flowing(fed) - flowing(a)) * t,
      );
    }
    const within = points.map((p) => cellAt(level, p));
    for (let k = 0; k + 1 < points.length; k += 1) {
      const from = within[k] ?? 0;
      const to = within[k + 1] ?? 0;
      listAround(from, first + k);
      if (to !== from) listAround(to, first + k);
    }
  }

  const cells = Int32Array.from(indexed).toSorted();
  const starts = new Int32Array(cells.length + 1);
  const segments: number[] = [];
  for (const [k, cell] of cells.entries()) {
    starts[k] = segments.length;
    for (const segment of listed[slots[cell] ?? -1] ?? [])
      segments.push(segment);
  }
  starts[cells.length] = segments.length;

  const drowned = lakes(drainage)
    .flatMap(({ cells: under, shore }) =>
      under.map((cell) => ({ cell, shore })),
    )
    .toSorted((a, b) => a.cell - b.cell);
  const rims = lakeRims(drainage, level, drowned);
  return {
    gridLevel: level,
    reach: Math.min(REACH_METRES, REACH_EDGES * cellEdge(level)),
    full,
    stations: Float64Array.from(stations),
    cells,
    starts,
    segments: Int32Array.from(segments),
    lakeCells: Int32Array.from(drowned, ({ cell }) => cell),
    lakeShores: Float32Array.from(drowned, ({ shore }) => shore),
    lakeGrounds: Float32Array.from(drowned, ({ cell }) => ground[cell] ?? 0),
    rimCells: Int32Array.from(rims, ([cell]) => cell),
    rimShores: Float32Array.from(rims, ([, shore]) => shore),
  };
}

/**
 * The cells around `drowned` whose ground stands over the shore of a
 * lake beside them, sorted, each with the highest such shore.
 */
function lakeRims(
  { ground }: Drainage,
  level: number,
  drowned: ReadonlyArray<{ readonly cell: number; readonly shore: number }>,
): Array<readonly [number, number]> {
  const under = new Set(drowned.map(({ cell }) => cell));
  const rims = new Map<number, number>();
  const ring = new Int32Array(8);
  for (const { cell, shore } of drowned) {
    const count = neighbours(level, cell, ring);
    for (let n = 0; n < count; n += 1) {
      const next = ring[n] ?? 0;
      if (under.has(next) || (ground[next] ?? 0) <= shore) continue;
      rims.set(next, Math.max(rims.get(next) ?? shore, shore));
    }
  }
  return [...rims].toSorted(([a], [b]) => a - b);
}

/** Where `cell` stands in the sorted `cells`, or −1. */
export function cellSlot(cells: Int32Array, cell: number): number {
  let low = 0;
  let high = cells.length - 1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    const at = cells[middle] ?? 0;
    if (at === cell) return middle;
    if (at < cell) low = middle + 1;
    else high = middle - 1;
  }
  return -1;
}
