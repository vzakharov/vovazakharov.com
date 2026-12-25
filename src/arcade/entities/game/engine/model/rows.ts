import { NOTHING, YOU } from '../../design';
import { cellAt, columnOf, lay, rowOf } from './board';
import { NOBODY } from './bodies';
import { apply } from './effects';
import type { Game, Tell } from './game';
import {
  AT,
  kindOf,
  PLAYER,
  real,
  tileAt,
  whole,
  type World,
  X,
  Y,
} from './world';

/** The fewest cells between two walls that are a row at all. */
const LEAST_RUN = 4;

/** Cells of one row side by side, from `from` up to and without `to`. */
export type Run = { from: number; to: number };

/** Calls `see` with every row there is from wall to wall, the lowest first. */
export function eachRun(
  { cells, wide, design }: Game,
  world: World,
  see: (run: Run) => void,
): void {
  const { wall } = design.board;
  for (let row = cells - wide; row >= 0; row -= wide) {
    let from = row;
    for (let to = row; to <= row + wide; to += 1) {
      const isEnd =
        to === row + wide || (wall !== NOTHING && tileAt(world, to) === wall);
      if (!isEnd) continue;
      if (to - from >= LEAST_RUN) see({ from, to });
      from = to + 1;
    }
  }
}

/** How many cells of a run are filled. */
export function filledIn(
  { fills }: Game,
  world: World,
  { from, to }: Run,
): number {
  let filled = 0;
  for (let cell = from; cell < to; cell += 1) {
    filled += fills[tileAt(world, cell)] ?? 0;
  }
  return filled;
}

/** Has what lies above `cell`, up to the next wall, come down on it. */
function comeDown(game: Game, world: World, cell: number): void {
  const { wall } = game.design.board;
  let to = cell;
  for (let from = cell - game.wide; from >= 0; from -= game.wide) {
    const tile = tileAt(world, from);
    if (wall !== NOTHING && tile === wall) break;
    lay(game, world, to, tile);
    to = from;
  }
  lay(game, world, to, NOTHING);
}

/**
 * Does to all that is wanted in a full run what the design has come of it.
 * What was laid there goes along with it, or becomes the same tile, and what
 * is above comes down where that leaves the run empty.
 */
function clear(game: Game, world: World, { from, to }: Run, tell: Tell): void {
  const { rowed, tiles } = game;
  for (const { a, b, does } of rowed) {
    const turned = does.find((effect) => effect.do === 'turn')?.into ?? NOTHING;
    const isKept = turned !== NOTHING && tiles[turned] !== null;
    for (let cell = from; cell < to; cell += 1) {
      const tile = tileAt(world, cell);
      if (tile === b) {
        const meeting = { a: PLAYER, b: NOBODY, cell };
        for (const effect of does) apply(game, world, effect, meeting, tell);
      } else if (tile === a) {
        lay(game, world, cell, isKept ? turned : NOTHING);
        world.whole[AT.score] =
          whole(world, AT.score) + 5 * whole(world, AT.round);
      }
    }
    for (let body = PLAYER + 1; body < whole(world, AT.bodies); body += 1) {
      if (b === YOU || kindOf(world, body) !== b) continue;
      const cell = cellAt(game, real(world, body, X), real(world, body, Y));
      if (cell < from || cell >= to) continue;
      const meeting = { a: PLAYER, b: body, cell };
      for (const effect of does) apply(game, world, effect, meeting, tell);
    }
  }
  const middle = columnOf(game, from) + (to - from) / 2;
  tell('close', rowed[0]?.a ?? NOTHING, middle, rowOf(game, from) + 0.5);
  for (let cell = from; cell < to; cell += 1) {
    if (tileAt(world, cell) !== NOTHING) return;
  }
  for (let cell = from; cell < to; cell += 1) comeDown(game, world, cell);
}

/** Has every row that is full from wall to wall go, or become what the design has it become. */
export function clearRows(game: Game, world: World, tell: Tell): void {
  const { rowed } = game;
  if (rowed.length === 0) return;
  const full: Run[] = [];
  eachRun(game, world, (run) => {
    if (filledIn(game, world, run) < run.to - run.from) return;
    for (let cell = run.from; cell < run.to; cell += 1) {
      const tile = tileAt(world, cell);
      if (!rowed.some(({ a, b }) => a === tile || b === tile)) continue;
      full.push(run);
      return;
    }
  });
  // From the top down, so that what comes down moves none that is yet to go.
  for (const run of full.toReversed()) clear(game, world, run, tell);
}
