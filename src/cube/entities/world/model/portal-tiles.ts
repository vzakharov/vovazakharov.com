import { mulberry32 } from '@/kernel/shared/lib/mulberry32';

import type { RolledMaze } from './maze';
import type { GridSquare } from './maze-bends';
import { DEEPEST_FLOOR } from './maze-dice';
import { CELL_SIDE } from './maze-lens';
import { cornerOf } from './maze-owners';
import { farRoom, type Wall } from './maze-regions';
import { type Cell, isRoom } from './room';
import { squareHolding } from './told-walls';

/**
 * How many rooms across a tile of a floor is, as a power of two and as a number.
 * A tile holds one portal at the most, so a floor may have one per 16 rooms.
 */
const TILE_LEVEL = 2n;
const TILE = 1n << TILE_LEVEL;

export const tileOf = ({ x, y }: Cell): Cell => ({
  x: x >> TILE_LEVEL,
  y: y >> TILE_LEVEL,
});

/** How many tiles across a square of rooms is. */
const TILES_ACROSS = CELL_SIDE / Number(TILE);

/** The tiles of `square`. */
export const tilesOf = ({ at }: GridSquare): Cell[] => {
  const first = tileOf(cornerOf(at));
  return Array.from({ length: TILES_ACROSS * TILES_ACROSS }, (_, i) => ({
    x: first.x + BigInt(i % TILES_ACROSS),
    y: first.y + BigInt(Math.floor(i / TILES_ACROSS)),
  }));
};

/** The square of rooms that `tile` of floor `n` is in. */
export const squareOfTile = (n: number, { x, y }: Cell): GridSquare =>
  squareHolding({ n, x: x << TILE_LEVEL, y: y << TILE_LEVEL });

/** How many bits number a floor's tiles east, and south as many. */
const tileBits = (n: number): bigint => BigInt(n - 1) - TILE_LEVEL;

const ROUNDS = [0, 1, 2, 3] as const;
/** A round's second word is rolled as that of the round this many on. */
const SECOND = 8;
const WORD_BITS = 32n;
if (tileBits(DEEPEST_FLOOR) > 2n * WORD_BITS) {
  throw new RangeError('Two words do not number the last floor');
}

/** One round's word for `half` of a number, as wide as a half is. */
function mixed(
  { bent }: RolledMaze,
  n: number,
  round: number,
  half: bigint,
): bigint {
  const word = (at: number): bigint =>
    BigInt(bent.mix.at({ n, round: at, half }));
  const wide = (word(round) << WORD_BITS) | word(round + SECOND);
  return wide & ((1n << tileBits(n)) - 1n);
}

/**
 * The number of a tile of floor `n`: a keyed shuffle of all of them, so that a
 * tile and its number are each found from the other without listing any. It is a
 * four-round Feistel network, a tile's two places being its two halves.
 */
export function numberOf(rolled: RolledMaze, n: number, tile: Cell): bigint {
  let [left, right] = [tile.y, tile.x];
  for (const round of ROUNDS) {
    [left, right] = [right, left ^ mixed(rolled, n, round, right)];
  }
  return (left << tileBits(n)) | right;
}

/** `numberOf`'s inverse. */
export function tileNumbered(
  rolled: RolledMaze,
  n: number,
  number: bigint,
): Cell {
  const bits = tileBits(n);
  let [left, right] = [number >> bits, number & ((1n << bits) - 1n)];
  for (const round of ROUNDS.toReversed()) {
    [left, right] = [right ^ mixed(rolled, n, round, left), left];
  }
  return { x: right, y: left };
}

/** How many walls a tile's rooms name between them. */
const WALLS = 2 * Number(TILE * TILE);

/** The wall a tile's portal takes: the first with nothing cut in it, in an order the tile rolls. */
export function wallOfTile(rolled: RolledMaze, n: number, tile: Cell): Wall {
  const random = mulberry32(rolled.bent.tile.at({ n, ...tile }));
  const across = Number(TILE);
  const tried = Array.from({ length: WALLS }, (_, i) => {
    const room = i >> 1;
    const wall: Wall = {
      across: i % 2 === 0 ? 'east' : 'south',
      x: tile.x * TILE + BigInt(room % across),
      y: tile.y * TILE + BigInt(Math.floor(room / across)),
    };
    return { order: random(), wall, far: farRoom(wall) };
  })
    .filter(({ far }) => isRoom(n, far.x, far.y))
    .toSorted((a, b) => a.order - b.order);
  const found = tried.find(({ wall }) => rolled.cutKind(n, wall) === 'wall');
  if (found === undefined) {
    throw new Error(
      `No wall left for a portal in tile (${tile.x}, ${tile.y}) of floor ${n}`,
    );
  }
  return found.wall;
}
