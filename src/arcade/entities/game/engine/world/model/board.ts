import { type KindId, NOTHING, YOU } from '../../../design';
import type { Game } from './game';
import { AT, tileAt, whole, type World } from './world';

/** No cell: off the board. */
export const OFF = -1;

/** The board's edges as a way over them goes: how each axis carries on, if it does. */
const goesRound = ({ design }: Game): { across: boolean; along: boolean } => {
  const { edges } = design.laws;
  const both = edges === 'wrap' || edges === 'twist';
  return { across: both || edges === 'tube', along: both };
};

const modulo = (value: number, by: number): number => {
  const rest = value % by;
  return rest < 0 ? rest + by : rest;
};

/** Where a point is once the edges have had their say; null where it is off the board. */
export function settled(
  game: Game,
  x: number,
  y: number,
): readonly [number, number] | null {
  const { wide, tall, design } = game;
  if (x >= 0 && y >= 0 && x < wide && y < tall) return [x, y];
  const { across, along } = goesRound(game);
  const overX = x < 0 || x >= wide;
  const overY = y < 0 || y >= tall;
  if ((overX && !across) || (overY && !along)) return null;
  const twisted = design.laws.edges === 'twist';
  // A point exactly on the far edge is upside down on the near one.
  const inX = Math.min(modulo(x, wide), wide - 1e-9);
  const inY = Math.min(modulo(y, tall), tall - 1e-9);
  return [
    twisted && overY ? Math.max(0, wide - 1e-9 - inX) : inX,
    twisted && overX ? Math.max(0, tall - 1e-9 - inY) : inY,
  ];
}

/** The cell a point is in, `OFF` where it is in none. */
export function cellAt(game: Game, x: number, y: number): number {
  const { wide, tall } = game;
  if (x >= 0 && y >= 0 && x < wide && y < tall) {
    return Math.floor(y) * wide + Math.floor(x);
  }
  const at = settled(game, x, y);
  return at === null ? OFF : Math.floor(at[1]) * wide + Math.floor(at[0]);
}

export const columnOf = ({ wide }: Game, cell: number): number => cell % wide;
export const rowOf = ({ wide }: Game, cell: number): number =>
  Math.floor(cell / wide);

/** The cell `(dx, dy)` cells from `cell`, `OFF` where that is off the board. */
export const cellBeside = (
  game: Game,
  cell: number,
  dx: number,
  dy: number,
): number =>
  cellAt(game, columnOf(game, cell) + dx + 0.5, rowOf(game, cell) + dy + 0.5);

/** The way from `from` to `to` along an axis `span` long, the short way where it goes round. */
const gap = (
  from: number,
  to: number,
  span: number,
  round: boolean,
): number => {
  const straight = to - from;
  if (!round) return straight;
  if (straight > span / 2) return straight - span;
  return straight < -span / 2 ? straight + span : straight;
};

export const gapAcross = (game: Game, from: number, to: number): number =>
  gap(from, to, game.wide, goesRound(game).across);

export const gapAlong = (game: Game, from: number, to: number): number =>
  gap(from, to, game.tall, goesRound(game).along);

/** Whether the tile of kind `tile` is solid at this tick. */
export function isSolid(game: Game, world: World, tile: KindId): boolean {
  if (tile === NOTHING || game.solid[tile] !== 1) return false;
  const blinks = game.tiles[tile]?.blinks ?? 0;
  return blinks === 0 || Math.floor(whole(world, AT.tick) / blinks) % 2 === 0;
}

/**
 * Whether a body of `kind` can be in `cell` as things lie. A void's outside
 * is open, and what goes there is gone.
 */
export function isOpen(
  game: Game,
  world: World,
  kind: KindId,
  cell: number,
): boolean {
  if (cell === OFF) return game.design.laws.edges === 'void';
  const tile = tileAt(world, cell);
  if (tile === NOTHING || !isSolid(game, world, tile)) return true;
  if (game.bodies[kind]?.ghostly === true) {
    // What falls is in the way of a ghost too, or it would die of walking by.
    return game.tiles[tile]?.falls !== true;
  }
  if (kind !== YOU) return false;
  return game.tiles[tile]?.dug === true || tile === game.design.laws.fills;
}

/** Whether a tile of `kind` is in the way for good: one that is so by turns will open. */
export const isShut = ({ solid, tiles }: Game, kind: KindId): boolean =>
  kind !== NOTHING && solid[kind] === 1 && tiles[kind]?.blinks === undefined;

/** Whether `cell` is off the board, or what lies there is in the way for good. */
export const isShutAt = (game: Game, world: World, cell: number): boolean =>
  cell === OFF || isShut(game, tileAt(world, cell));

/** A number of `cell`'s own, for `AT.walls` to be made of. */
function stampOf(cell: number): number {
  const spread = Math.imul(cell + 1, 0x9e_37_79_b1);
  const mixed = Math.imul(spread ^ (spread >>> 15), 0x85_eb_ca_77);
  return mixed ^ (mixed >>> 13);
}

/** Lays `kind` in `cell`, in place of what lies there. */
export function lay(
  game: Game,
  world: World,
  cell: number,
  kind: KindId,
): void {
  const { tiles } = game;
  const was = tileAt(world, cell);
  if (was === kind) return;
  if (isShut(game, was) !== isShut(game, kind)) {
    world.whole[AT.walls] = whole(world, AT.walls) ^ stampOf(cell);
  }
  const tick = whole(world, AT.tick);
  if (was !== NOTHING) {
    world.whole[AT.counts + was] = whole(world, AT.counts + was) - 1;
    const again = tiles[was]?.stock.again ?? 0;
    if (again > 0 && whole(world, AT.due + was) === 0) {
      world.whole[AT.due + was] = tick + again;
    }
  }
  if (kind !== NOTHING) {
    world.whole[AT.counts + kind] = whole(world, AT.counts + kind) + 1;
  }
  world.tiles[cell] = kind;
  world.ages[cell] = 0;
}
