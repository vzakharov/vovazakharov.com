import type { WithWide } from '@/kernel/shared/typings';

import { memo } from '@/dice/shared/lib/memo';

import type { Cell, Floored } from '../../room';

/** The narrowest bend and the widest, as powers of two: a longer line wanders by the widest over and over. */
export const NARROWEST_BEND = 2;
const WIDEST = 12;

/** How many nodes across a tile is: a power of two. */
export const TILE_SPAN = 16;

/** A square of a grid laid over floor `n`, by its place among the grid's. */
export type GridSquare = Floored & { at: Cell };

/**
 * The nodes of one bend over a square of `TILE_SPAN` by `TILE_SPAN` of them,
 * and the squares of its grid they begin: their pushes and reaches as they come
 * to be known. Tiles are found from one another, since looking one up by its
 * place costs more than all that is done with it.
 */
export type Tile = GridSquare & {
  /** How wide the bend is, as a power of two. */
  doublings: number;
  /** The place of its own first node. */
  first: Cell;
  /** How many of its nodes east and south the floor's far edge is. */
  last: readonly [east: number, south: number];
  /** East and south, node by node; not a number until asked for. */
  pushes: Float64Array;
  reaches: Float64Array;
  /** The nine tiles about it, itself in the middle. */
  around: Array<Tile | undefined>;
  /** The tile of the next wider bend that holds its ground. */
  wider?: Tile;
};

/** A bend as seen from a lens's room: `(offEast, offSouth)` into the square that node `(i0, j0)` of `tile` begins. */
export type Bend = WithWide & {
  tile: Tile;
  offEast: number;
  offSouth: number;
  i0: number;
  j0: number;
};

const widestOn = (n: number): number => Math.min(WIDEST, n - 2);

export type Bends = {
  tileAt: (n: number, doublings: number, at: Cell) => Tile;
  /** The tile `dx` east and `dy` south of `tile`. */
  tileBy: (tile: Tile, dx: number, dy: number) => Tile;
  /** The bends from `tile`'s on, as seen from the room of its node `(i, j)`. */
  bendsFrom: (tile: Tile, i: number, j: number) => Bend[];
};

/** Where a floor's bends are kept, tile by tile. */
export function bends(): Bends {
  const tiles = memo<Tile>(2 ** 11);

  const tileAt = (n: number, doublings: number, { x, y }: Cell): Tile =>
    tiles(`${n}/${doublings}/${x}/${y}`, () => {
      const span = BigInt(TILE_SPAN);
      const first = { x: x * span, y: y * span };
      const last = 1n << BigInt(n - 1 - doublings);
      return {
        n,
        doublings,
        at: { x, y },
        first,
        last: [Number(last - first.x), Number(last - first.y)],
        pushes: new Float64Array(2 * TILE_SPAN * TILE_SPAN).fill(Number.NaN),
        reaches: new Float64Array(TILE_SPAN * TILE_SPAN).fill(Number.NaN),
        around: [],
      };
    });

  function tileBy(tile: Tile, dx: number, dy: number): Tile {
    const { n, doublings, at, around } = tile;
    const find = (): Tile =>
      tileAt(n, doublings, { x: at.x + BigInt(dx), y: at.y + BigInt(dy) });
    if (Math.abs(dx) > 1 || Math.abs(dy) > 1) return find();
    return (around[3 * dy + dx + 4] ??= find());
  }

  const widerThan = (tile: Tile): Tile =>
    (tile.wider ??= tileAt(tile.n, tile.doublings + 1, {
      x: tile.at.x >> 1n,
      y: tile.at.y >> 1n,
    }));

  /** The next wider bend from the same room. */
  const widened = ({ tile, wide, offEast, offSouth, i0, j0 }: Bend): Bend => ({
    tile: widerThan(tile),
    wide: 2 * wide,
    offEast: offEast + (i0 % 2) * wide,
    offSouth: offSouth + (j0 % 2) * wide,
    i0: (i0 >> 1) + (tile.at.x % 2n === 0n ? 0 : TILE_SPAN / 2),
    j0: (j0 >> 1) + (tile.at.y % 2n === 0n ? 0 : TILE_SPAN / 2),
  });

  function bendsFrom(tile: Tile, i: number, j: number): Bend[] {
    const wide = 2 ** tile.doublings;
    let bend: Bend = { tile, wide, offEast: 0, offSouth: 0, i0: i, j0: j };
    const found = [bend];
    while (bend.tile.doublings < widestOn(tile.n)) {
      bend = widened(bend);
      found.push(bend);
    }
    return found;
  }

  return { tileAt, tileBy, bendsFrom };
}
