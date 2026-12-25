import { NOTHING, YOU } from '../../design';
import { cellAt, OFF } from './board';
import type { Game } from './game';
import { restingCells } from './piece';
import { eachRun, filledIn, type Run } from './rows';
import { heightOf } from './slope';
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

/** How many tiles in a run are wanted out of it. */
function wantedIn({ rowed }: Game, world: World, { cells, from, to }: Run) {
  let wanted = 0;
  for (let at = from; at < to; at += 1) {
    const tile = tileAt(world, cells[at] ?? OFF);
    if (rowed.some(({ b }) => b === tile)) wanted += 1;
  }
  return wanted;
}

/** At which heights there is a body that is wanted out of its row. */
function haunted(game: Game, world: World): ReadonlySet<number> {
  const heights = new Set<number>();
  const kinds = game.rowed.map(({ b }) => b).filter((b) => b !== YOU);
  if (kinds.every((kind) => game.bodies[kind] === null)) return heights;
  for (let body = 1; body < whole(world, AT.bodies); body += 1) {
    if (!kinds.includes(kindOf(world, body))) continue;
    const cell = cellAt(game, real(world, body, X), real(world, body, Y));
    heights.add(heightOf(game, world, cell));
  }
  return heights;
}

/** How nearly full the rows are, those most of all that something wanted is in. */
function filling(game: Game, world: World): number {
  const heights = haunted(game, world);
  let worth = 0;
  eachRun(game, world, (run) => {
    const long = run.to - run.from;
    const share = filledIn(game, world, run) / long;
    const isHaunted = heights.has(run.height);
    const wanted = wantedIn(game, world, run) / long + Number(isHaunted);
    // Nearly full is worth far more than twice half full.
    const nearly = share * share * share;
    worth += nearly * (WEIGHS.row + WEIGHS.wanted * Math.min(1, wanted));
  });
  return worth;
}

/** What is wrong with a heap that more comes down on: its height, and the gaps in it. */
function burden(game: Game, world: World): number {
  const { rowed, design, levels, flanks } = game;
  const { wall } = design.board;
  const turn = whole(world, AT.down);
  const most = levels[turn]?.length ?? 0;
  const brink = most - 1 - Math.floor(most / 3);
  let worth = 0;
  for (const flank of flanks[turn] ?? []) {
    let last: number | null = null;
    for (const line of flank) {
      let top = OFF;
      let gaps = 0;
      for (const cell of line) {
        const tile = tileAt(world, cell);
        if (tile === NOTHING) gaps += Number(top !== OFF);
        else if (top === OFF && tile !== wall) top = cell;
      }
      const high = top === OFF ? 0 : heightOf(game, world, top);
      const over = Math.max(0, high - brink);
      worth += over * over * WEIGHS.brink;
      if (rowed.length > 0) {
        const step = last === null ? 0 : Math.abs(high - last);
        worth += high * WEIGHS.high + gaps * WEIGHS.gap + step * WEIGHS.step;
      }
      last = high;
    }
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
