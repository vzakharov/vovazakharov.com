/**
 * The lens a deep floor is seen through: it puts every room somewhere on a grid
 * of 16×16 cells, and the rooms of a cell are a region of the maze. Cells sit
 * in blocks of four, those in bigger blocks, so which regions a room is inside
 * of is plain arithmetic on its cell, however wide the floor.
 *
 * The lens is a run of shears, narrow bends first, each moving rooms along one
 * axis by a noise whose slope along that axis stays under 1. Such a shear never
 * folds, so neither does the run.
 *
 * **Why every floor is one piece.** No place is stretched over `MOST_STRETCH`
 * times, which is under 8: `reachOf` leaves each bend only what the wider ones,
 * bounded from above over all the ground it moves, have not used. So a corner
 * of a room lands less than 4 from the room's middle, a quarter of a cell.
 * Hence:
 *
 * 1. The room the middle of a cell comes from is that cell's: none is empty.
 *    Likewise any room landing over 4 deep in a cell is joined to that one by
 *    rooms of the cell alone, so only rooms by a border can be stranded.
 * 2. The rooms on the line between the middles of two cells side by side land
 *    within 4 of it, so each belongs to one of the two, or is stranded by the
 *    middle of their side, where `maze-regions.ts` leaves it to those two. Going
 *    along the line, somewhere a room of the one is next to a room of the other.
 * 3. A gate therefore stands wherever it is rolled, and three of them join the
 *    four parts of a block. One cell is one piece, so every block is.
 *
 * `room-names.ts` finds the rooms put in one place by the same bound.
 *
 * **Only sums, products, quotients and square roots may enter here**, which
 * every machine rounds alike: with a sine, two players' floors could differ.
 */
import {
  type Bend,
  bends as bendTiles,
  NARROWEST_BEND,
  type Tile,
  TILE_SPAN,
} from './maze-bends';
import type { Push } from './maze-dice';
import type { Cell } from './room';

/** How many rooms across a cell of the grid is, as a power of two and as a number. */
export const CELL_LEVEL = 4;
export const CELL_SIDE = 2 ** CELL_LEVEL;

/** The most the bends together may stretch any place, in times over. */
export const MOST_STRETCH = 7.9;
if (MOST_STRETCH >= CELL_SIDE / 2)
  throw new RangeError('Neighbouring cells may part');

/** How far a bend may push a room at the most, as a share of the bend's width; under 0.5 nothing folds. */
const fullOf = (level: number): number => (level < 5 ? 0.4 : 0.22);

/** How many times over the wider bends may squeeze a place before the rest ease off: looks alone hang on it. */
const SQUEEZE = 3.5;

/** How much a bend whose pushes are at most `e` of its width stretches at the most. */
const stretchBy = (e: number): number => 1 + 4 * e + 8 * e * e;
/** `stretchBy`'s inverse. */
const pushFor = (stretch: number): number =>
  (Math.sqrt(2 * stretch - 1) - 1) / 4;

/** A point, in rooms east and south of a lens's own room. */
export type Point = readonly [east: number, south: number];

/** The bends, narrowest first, as seen from one room of a floor. */
export type Lens = readonly Bend[];

/** A stretch of ground, from its west side to its east one and from north to south. */
type Ground = readonly [x0: number, x1: number, y0: number, y1: number];

/** The squares about a node, by the steps to the nodes they begin at. */
const ABOUT = [
  [-1, -1],
  [-1, 0],
  [0, -1],
  [0, 0],
] as const;

const AXES = [0, 1] as const;
type Axis = (typeof AXES)[number];

const leastOf = (a0: number, a1: number, b0: number, b1: number): number =>
  Math.min(a0 * b0, a0 * b1, a1 * b0, a1 * b1);
const mostOf = (a0: number, a1: number, b0: number, b1: number): number =>
  Math.max(a0 * b0, a0 * b1, a1 * b0, a1 * b1);

export type Lenses = {
  /** The lens from the north-west room of `cell`, or of the 16×16 rooms that far on. */
  lensAt: (n: number, cell: Cell) => Lens;
  lensed: (lens: Lens, at: Point) => Point;
  unlensed: (lens: Lens, at: Point) => Point;
  /** For the checks: the bound `reachOf` holds the bends by. */
  stretchOver: (lens: Lens, ground: Ground) => number;
};

/** Whether node `(i, j)` of a tile is past its sides, and so another tile's. */
const isPast = (i: number, j: number): boolean =>
  i < 0 || j < 0 || i >= TILE_SPAN || j >= TILE_SPAN;

/** Where in its own tile the `i`th node of a row or a column of a tile's is. */
const withinTile = (i: number): number => i & (TILE_SPAN - 1);

/** How near `undone` comes to its place, in rooms. */
const NEAR = 1e-3;

/** The place a shear, moving each by up to `most`, moves to `goal`: found by halving. */
function undone(
  goal: number,
  most: number,
  by: (from: number) => number,
): number {
  let [low, high] = [goal - most, goal + most];
  while (high - low > NEAR) {
    const middle = (low + high) / 2;
    if (middle + by(middle) < goal) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

export function lenses(push: Push): Lenses {
  const { tileAt, tileBy, bendsFrom } = bendTiles();

  function lensAt(n: number, { x, y }: Cell): Lens {
    // A cell is so many of the narrowest bend's nodes across, a tile so many cells.
    const nodes = 2 ** (CELL_LEVEL - NARROWEST_BEND);
    const cells = BigInt(TILE_SPAN / nodes);
    const tile = tileAt(n, NARROWEST_BEND, { x: x / cells, y: y / cells });
    return bendsFrom(
      tile,
      Number(x % cells) * nodes,
      Number(y % cells) * nodes,
    );
  }

  /** The tile that holds node `(i, j)` of `tile`, a node past its sides. */
  const holderOf = (tile: Tile, i: number, j: number): Tile =>
    tileBy(tile, Math.floor(i / TILE_SPAN), Math.floor(j / TILE_SPAN));

  /**
   * A bend's push along `axis` at node `(i, j)` of `tile`, which may be one of a
   * tile by it: as rolled, but no more than any of the four squares about the
   * node can bear, and never across the floor's own edges, so that the floor
   * maps onto itself.
   */
  function pushAt(tile: Tile, i: number, j: number, axis: Axis): number {
    if (isPast(i, j)) {
      return pushAt(holderOf(tile, i, j), withinTile(i), withinTile(j), axis);
    }
    const { n, doublings, first, last, pushes } = tile;
    const spot = 2 * (j * TILE_SPAN + i);
    const known = pushes[spot + axis] ?? Number.NaN;
    if (!Number.isNaN(known)) return known;
    const [x, y] = [first.x + BigInt(i), first.y + BigInt(j)];
    let reach = fullOf(doublings);
    for (const [dx, dy] of ABOUT) {
      reach = Math.min(reach, reachAt(tile, i + dx, j + dy));
    }
    const [east, south] = push({ n, level: doublings, x, y });
    pushes[spot] = x <= 0n || i >= last[0] ? 0 : east * reach;
    pushes[spot + 1] = y <= 0n || j >= last[1] ? 0 : south * reach;
    return pushes[spot + axis] ?? 0;
  }

  /** The pushes along an axis at the four corners of a square, as `cornersOf` last read them. */
  const corners = new Float64Array(4);

  /** Reads into `corners` the pushes along `axis` about the square node `(i, j)` of `tile` begins, row by row. */
  function cornersOf(tile: Tile, i: number, j: number, axis: Axis): void {
    if (i >= 0 && j >= 0 && i < TILE_SPAN - 1 && j < TILE_SPAN - 1) {
      const { pushes } = tile;
      const spot = 2 * (j * TILE_SPAN + i) + axis;
      const sum =
        (corners[0] = pushes[spot] ?? Number.NaN) +
        (corners[1] = pushes[spot + 2] ?? Number.NaN) +
        (corners[2] = pushes[spot + 2 * TILE_SPAN] ?? Number.NaN) +
        (corners[3] = pushes[spot + 2 * TILE_SPAN + 2] ?? Number.NaN);
      if (!Number.isNaN(sum)) return;
    }
    // Working a push out reads corners of its own, so all come first.
    for (let at = 0; at < 4; at += 1)
      pushAt(tile, i + (at % 2), j + (at >> 1), axis);
    for (let at = 0; at < 4; at += 1) {
      corners[at] = pushAt(tile, i + (at % 2), j + (at >> 1), axis);
    }
  }

  /** How far `bend` moves the point `(x, y)` along `axis`. */
  function moved(bend: Bend, x: number, y: number, axis: Axis): number {
    const { tile, wide, offEast, offSouth, i0, j0 } = bend;
    const [u, v] = [(offEast + x) / wide, (offSouth + y) / wide];
    const [i, j] = [Math.floor(u), Math.floor(v)];
    const [east, south] = [u - i, v - j];
    cornersOf(tile, i0 + i, j0 + j, axis);
    const m00 = corners[0] ?? 0;
    const m10 = corners[1] ?? 0;
    const m01 = corners[2] ?? 0;
    const m11 = corners[3] ?? 0;
    const over = m00 * (1 - east) + m10 * east;
    const under = m01 * (1 - east) + m11 * east;
    return wide * (over * (1 - south) + under * south);
  }

  /** Where the lens puts a point. */
  function lensed(bends: Lens, [east, south]: Point): Point {
    let [x, y] = [east, south];
    for (const bend of bends) {
      x += moved(bend, x, y, 0);
      y += moved(bend, x, y, 1);
    }
    return [x, y];
  }

  /** The point the lens puts at `at`: the shears undone, the widest first. */
  function unlensed(bends: Lens, at: Point): Point {
    let [x, y] = at;
    for (const bend of bends.toReversed()) {
      const most = bend.wide * fullOf(0);
      const [east, south] = [x, y];
      y = undone(south, most, (from) => moved(bend, east, from, 1));
      const by = y;
      x = undone(east, most, (from) => moved(bend, from, by, 0));
    }
    return [x, y];
  }

  /**
   * At least how many times over the lens stretches any place of `ground`: the
   * larger row of the slope's matrix, each entry kept as the least and the most
   * it can be anywhere in there, bend by bend.
   */
  function stretchOver(bends: Lens, [x0, x1, y0, y1]: Ground): number {
    // What the coming shear moves along, and what lies across it: the ground's
    // two sides that way, and the row's two entries. They change places after
    // every shear.
    let [a0, a1, b0, b1] = [x0, x1, y0, y1];
    let [p0, p1, q0, q1] = [1, 1, 0, 0];
    let [r0, r1, s0, s1] = [0, 0, 1, 1];
    for (const { tile, wide, offEast, offSouth, i0, j0 } of bends) {
      for (const axis of AXES) {
        const isEast = axis === 0;
        const ra = isEast ? offEast : offSouth;
        const rb = isEast ? offSouth : offEast;
        const u0 = (ra + a0) / wide;
        const u1 = (ra + a1) / wide;
        const v0 = (rb + b0) / wide;
        const v1 = (rb + b1) / wide;
        // The push's slope along itself and across, and how far the ground goes.
        let along0 = Infinity;
        let along1 = -Infinity;
        let across0 = Infinity;
        let across1 = -Infinity;
        let low = Infinity;
        let high = -Infinity;
        for (let i = Math.floor(u0); i <= u1; i += 1) {
          for (let j = Math.floor(v0); j <= v1; j += 1) {
            cornersOf(tile, i0 + (isEast ? i : j), j0 + (isEast ? j : i), axis);
            const m00 = corners[0] ?? 0;
            const d10 = (corners[isEast ? 1 : 2] ?? 0) - m00;
            const d01 = (corners[isEast ? 2 : 1] ?? 0) - m00;
            const twist = (corners[3] ?? 0) - m00 - d10 - d01;
            const f0 = Math.max(0, u0 - i);
            const f1 = Math.min(1, u1 - i);
            const g0 = Math.max(0, v0 - j);
            const g1 = Math.min(1, v1 - j);
            const alongA = d10 + twist * g0;
            const alongB = d10 + twist * g1;
            const acrossA = d01 + twist * f0;
            const acrossB = d01 + twist * f1;
            along0 = Math.min(along0, alongA, alongB);
            along1 = Math.max(along1, alongA, alongB);
            across0 = Math.min(across0, acrossA, acrossB);
            across1 = Math.max(across1, acrossA, acrossB);
            const near = i + f0 + (m00 + d10 * f0);
            const far = i + f1 + (m00 + d10 * f1);
            low = Math.min(low, near + Math.min(acrossA * g0, acrossA * g1));
            high = Math.max(high, far + Math.max(acrossB * g0, acrossB * g1));
          }
        }
        // The row along the push becomes itself `1 + along` times over and the
        // other one `across` times over.
        const [t0, t1] = [1 + along0, 1 + along1];
        const next0 =
          leastOf(t0, t1, p0, p1) + leastOf(across0, across1, r0, r1);
        const next1 = mostOf(t0, t1, p0, p1) + mostOf(across0, across1, r0, r1);
        const other0 =
          leastOf(t0, t1, q0, q1) + leastOf(across0, across1, s0, s1);
        const other1 =
          mostOf(t0, t1, q0, q1) + mostOf(across0, across1, s0, s1);
        [p0, p1, q0, q1] = [r0, r1, s0, s1];
        [r0, r1, s0, s1] = [next0, next1, other0, other1];
        [a0, a1, b0, b1] = [b0, b1, low * wide - ra, high * wide - ra];
      }
    }
    return Math.max(
      Math.max(-p0, p1) + Math.max(-q0, q1),
      Math.max(-r0, r1) + Math.max(-s0, s1),
    );
  }

  /**
   * The most a bend may push the corners of the square that node `(i, j)` of
   * `tile` begins, as a share of its width: with the wider bends stretching by at
   * most `u` wherever it can move a room of the square to, `u` times its own
   * stretch is `MOST_STRETCH`. Any at all for a square off the floor.
   */
  function reachAt(tile: Tile, i: number, j: number): number {
    if (isPast(i, j)) {
      return reachAt(holderOf(tile, i, j), withinTile(i), withinTile(j));
    }
    const { at, last, reaches } = tile;
    if (at.x < 0n || at.y < 0n || i >= last[0] || j >= last[1]) return Infinity;
    const spot = j * TILE_SPAN + i;
    const known = reaches[spot] ?? Number.NaN;
    if (!Number.isNaN(known)) return known;
    return (reaches[spot] = reachOf(tile, i, j));
  }

  function reachOf(tile: Tile, i: number, j: number): number {
    const { doublings, last, first } = tile;
    const full = fullOf(doublings);
    const wide = 2 ** doublings;
    const lens = bendsFrom(tile, i, j).slice(1);
    if (lens.length === 0) return full;
    const spare = full * wide;
    const ground: Ground = [
      first.x === 0n && i === 0 ? 0 : -spare,
      wide + (i === last[0] - 1 ? 0 : spare),
      first.y === 0n && j === 0 ? 0 : -spare,
      wide + (j === last[1] - 1 ? 0 : spare),
    ];
    // Up to here the bend keeps its full push.
    const enough = MOST_STRETCH / stretchBy(full);
    const u = boundOver(lens, ground, enough);
    const left =
      u <= enough ? full : u >= MOST_STRETCH ? 0 : pushFor(MOST_STRETCH / u);
    return left * easeOf(lens, wide);
  }

  /**
   * `stretchOver` a ground, no closer than `enough`: the most over its quarters,
   * a tighter bound than over the whole, which alone will do under `enough`.
   */
  function boundOver(lens: Lens, ground: Ground, enough: number): number {
    if (stretchOver(lens, ground) <= enough) return enough;
    const [x0, x1, y0, y1] = ground;
    const [x, y] = [(x0 + x1) / 2, (y0 + y1) / 2];
    return Math.max(
      enough,
      stretchOver(lens, [x0, x, y0, y]),
      stretchOver(lens, [x, x1, y0, y]),
      stretchOver(lens, [x0, x, y, y1]),
      stretchOver(lens, [x, x1, y, y1]),
    );
  }

  /** 1 where the wider bends squeeze a square little, down to 0 where they do it `SQUEEZE` times over. */
  function easeOf(lens: Lens, wide: number): number {
    const half = wide / 2;
    const [east, west] = [lensed(lens, [wide, half]), lensed(lens, [0, half])];
    const [south, north] = [
      lensed(lens, [half, wide]),
      lensed(lens, [half, 0]),
    ];
    const a = (east[0] - west[0]) / wide;
    const b = (south[0] - north[0]) / wide;
    const c = (east[1] - west[1]) / wide;
    const d = (south[1] - north[1]) / wide;
    const [sum, det] = [a * a + b * b + c * c + d * d, a * d - b * c];
    // The smaller singular value of the slope's matrix.
    const spread = Math.sqrt(Math.max(0, sum * sum - 4 * det * det));
    const least = Math.sqrt(Math.max(1e-9, (sum - spread) / 2));
    const ease = ((SQUEEZE - 1 / least) / (SQUEEZE - 1)) * 2;
    return Math.max(0, Math.min(1, ease));
  }

  return { lensAt, lensed, unlensed, stretchOver };
}
