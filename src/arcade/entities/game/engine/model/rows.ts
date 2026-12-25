import { FOUR_WAYS, NOTHING, YOU } from '../../design';
import { cellAt, cellBeside, columnOf, lay, OFF, rowOf } from './board';
import { NOBODY } from './bodies';
import { apply } from './effects';
import type { Game, Tell } from './game';
import { heightOf } from './slope';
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

/**
 * Cells of one height side by side, from `from` up to and without `to` of
 * `cells`: a row, or a column where it is sideways down, or a ring round the
 * middle, which walls cut and so does its upper left corner.
 */
export type Run = {
  cells: readonly number[];
  height: number;
  from: number;
  to: number;
};

/** Calls `see` with every run there is from wall to wall, the lowest first. */
export function eachRun(
  { levels, design }: Game,
  world: World,
  see: (run: Run) => void,
): void {
  const { wall } = design.board;
  const now = levels[whole(world, AT.down)] ?? [];
  let height = 0;
  for (const cells of now) {
    let from = 0;
    for (let to = 0; to <= cells.length; to += 1) {
      const cell = cells[to] ?? OFF;
      const isEnd =
        cell === OFF || (wall !== NOTHING && tileAt(world, cell) === wall);
      if (!isEnd) continue;
      if (to - from >= LEAST_RUN) see({ cells, height, from, to });
      from = to + 1;
    }
    height += 1;
  }
}

const cellsIn = ({ cells, from, to }: Run): readonly number[] =>
  cells.slice(from, to);

/** How many cells of a run are filled. */
export function filledIn(
  { fills }: Game,
  world: World,
  { cells, from, to }: Run,
): number {
  let filled = 0;
  for (let at = from; at < to; at += 1) {
    filled += fills[tileAt(world, cells[at] ?? OFF)] ?? 0;
  }
  return filled;
}

/** The ways up from `cell`; from the corner of a ring there are two. */
const waysUp = (game: Game, world: World, cell: number) =>
  FOUR_WAYS.filter(([dx, dy]) => {
    const above = cellBeside(game, cell, dx, dy);
    if (above === OFF) return false;
    return heightOf(game, world, above) === heightOf(game, world, cell) + 1;
  });

/** Has what lies above `cell`, up to the next wall, come down on it. */
function comeDown(game: Game, world: World, cell: number): void {
  const { wall } = game.design.board;
  const ways = waysUp(game, world, cell);
  const [dx, dy] = ways.find(
    ([x, y]) => tileAt(world, cellBeside(game, cell, x, y)) !== NOTHING,
  ) ??
    ways[0] ?? [0, 0];
  let to = cell;
  for (let height = heightOf(game, world, cell) + 1; ; height += 1) {
    const from = cellBeside(game, to, dx, dy);
    if (from === OFF || heightOf(game, world, from) !== height) break;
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
function clear(game: Game, world: World, run: Run, tell: Tell): void {
  const { rowed, tiles } = game;
  const cells = cellsIn(run);
  for (const { a, b, does } of rowed) {
    const turned = does.find((effect) => effect.do === 'turn')?.into ?? NOTHING;
    const isKept = turned !== NOTHING && tiles[turned] !== null;
    for (const cell of cells) {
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
      if (!cells.includes(cell)) continue;
      const meeting = { a: PLAYER, b: body, cell };
      for (const effect of does) apply(game, world, effect, meeting, tell);
    }
  }
  const ends = [cells[0] ?? 0, cells.at(-1) ?? 0];
  const mean = (at: (game: Game, cell: number) => number): number =>
    ends.reduce((sum, cell) => sum + at(game, cell) + 0.5, 0) / 2;
  tell('close', rowed[0]?.a ?? NOTHING, mean(columnOf), mean(rowOf));
  if (cells.some((cell) => tileAt(world, cell) !== NOTHING)) return;
  for (const cell of cells) comeDown(game, world, cell);
}

/** Has every row that is full from wall to wall go, or become what the design has it become. */
export function clearRows(game: Game, world: World, tell: Tell): void {
  const { rowed } = game;
  if (rowed.length === 0) return;
  const full: Run[] = [];
  eachRun(game, world, (run) => {
    if (filledIn(game, world, run) < run.to - run.from) return;
    const isWanted = cellsIn(run).some((cell) => {
      const tile = tileAt(world, cell);
      return rowed.some(({ a, b }) => a === tile || b === tile);
    });
    if (isWanted) full.push(run);
  });
  // From the top down, so that what comes down moves none that is yet to go.
  for (const run of full.toReversed()) clear(game, world, run, tell);
}
