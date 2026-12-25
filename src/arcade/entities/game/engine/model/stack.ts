import { NOTHING, YOU } from '../../design';
import { cellAt } from './board';
import type { Game } from './game';
import { restingCells } from './piece';
import { eachRun, filledIn, type Run } from './rows';
import { AT, kindOf, real, tileAt, whole, type World, X, Y } from './world';

/** What there is to be said for a heap and against it, as one who fills rows weighs it. */
const WEIGHS = {
  /** A row that is full, beside one that is empty, and what is wanted in it. */
  row: 40,
  wanted: 90,
  /** Of a heap that comes from above: a cell of it, a gap under one, a step from column to column, and a cell too near the top. */
  high: 5,
  gap: 16,
  step: 2,
  brink: 12,
};

/** How many things in a run are wanted out of it: tiles, or bodies standing there. */
function wantedIn({ rowed }: Game, world: World, { from, to }: Run) {
  let wanted = 0;
  for (let cell = from; cell < to; cell += 1) {
    const tile = tileAt(world, cell);
    if (rowed.some(({ b }) => b === tile)) wanted += 1;
  }
  return wanted;
}

/** Which rows have a body in them that is wanted out of it. */
function haunted(game: Game, world: World): ReadonlySet<number> {
  const rows = new Set<number>();
  const kinds = game.rowed.map(({ b }) => b).filter((b) => b !== YOU);
  if (kinds.every((kind) => game.bodies[kind] === null)) return rows;
  for (let body = 1; body < whole(world, AT.bodies); body += 1) {
    if (!kinds.includes(kindOf(world, body))) continue;
    const cell = cellAt(game, real(world, body, X), real(world, body, Y));
    rows.add(Math.floor(cell / game.wide));
  }
  return rows;
}

/** How nearly full the rows are, those most of all that something wanted is in. */
function filling(game: Game, world: World): number {
  const rows = haunted(game, world);
  let worth = 0;
  eachRun(game, world, (run) => {
    const long = run.to - run.from;
    const share = filledIn(game, world, run) / long;
    const isHaunted = rows.has(Math.floor(run.from / game.wide));
    const wanted = wantedIn(game, world, run) / long + Number(isHaunted);
    // Nearly full is worth far more than twice half full.
    const nearly = share * share * share;
    worth += nearly * (WEIGHS.row + WEIGHS.wanted * Math.min(1, wanted));
  });
  return worth;
}

/** What is wrong with a heap that more comes down on: its height, and the gaps in it. */
function burden(game: Game, world: World): number {
  const { wide, tall, rowed, design } = game;
  const { wall } = design.board;
  const brink = Math.floor(tall / 3);
  let worth = 0;
  let last = 0;
  for (let column = 1; column < wide - 1; column += 1) {
    let top = tall;
    let gaps = 0;
    for (let row = 1; row < tall - 1; row += 1) {
      const tile = tileAt(world, row * wide + column);
      if (tile !== NOTHING && tile !== wall) top = Math.min(top, row);
      if (tile === NOTHING && top < row) gaps += 1;
    }
    const high = top === tall ? 0 : tall - 1 - top;
    const over = Math.max(0, brink - top);
    worth += over * over * WEIGHS.brink;
    if (rowed.length > 0) {
      const step = column === 1 ? 0 : Math.abs(high - last);
      worth += high * WEIGHS.high + gaps * WEIGHS.gap + step * WEIGHS.step;
    }
    last = high;
  }
  return worth;
}

/**
 * What a board is worth for how its rows fill up, 0 in a game with neither rows
 * nor a heap. A piece on its way down since before `since` counts as lying
 * where it would come to rest; one that came later nobody has steered yet.
 */
export function heapWorth(game: Game, world: World, since: number): number {
  const { rowed, design } = game;
  const { falling } = design;
  if (falling === undefined) {
    return rowed.length === 0 ? 0 : filling(game, world);
  }
  const isNew = whole(world, AT.came) > since;
  const lying = (isNew ? [] : restingCells(game, world)).map(
    (cell) => [cell, tileAt(world, cell)] as const,
  );
  for (const [cell] of lying) world.tiles[cell] = falling.of;
  const worth =
    (rowed.length === 0 ? 0 : filling(game, world)) - burden(game, world);
  for (const [cell, tile] of lying) world.tiles[cell] = tile;
  return worth;
}
