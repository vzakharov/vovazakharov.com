import { FOUR_WAYS, type KindId } from '../../../design';
import { cellBeside, isShut, OFF } from './board';
import type { Game } from './game';
import { AT, tileAt, whole, type World } from './world';

/** How many steps a cell is from anywhere it cannot be got to from. */
export const NO_WAY = 9999;

/** How many cells' steps are kept for a game before all are counted anew. */
const KEPT = 400;

/** The steps from everywhere to a cell, by the walls and the cell as one number, for each game somebody asks of. */
const kept = new WeakMap<Game, Map<number, Int16Array>>();

function counted(game: Game, world: World, to: number): Int16Array {
  const steps = new Int16Array(game.cells).fill(NO_WAY);
  const queue = [to];
  steps[to] = 0;
  for (const cell of queue) {
    const next = (steps[cell] ?? 0) + 1;
    for (const [dx, dy] of FOUR_WAYS) {
      const beside = cellBeside(game, cell, dx, dy);
      if (beside === OFF || (steps[beside] ?? 0) <= next) continue;
      if (isShut(game, tileAt(world, beside))) continue;
      steps[beside] = next;
      queue.push(beside);
    }
  }
  return steps;
}

/** How many steps every cell is from `to` as the walls are, `NO_WAY` for one there is no way from. */
export function stepsTo(game: Game, world: World, to: number): Int16Array {
  let known = kept.get(game);
  if (known === undefined) {
    known = new Map();
    kept.set(game, known);
  }
  const key = whole(world, AT.walls) * game.cells + to;
  const found = known.get(key);
  if (found !== undefined) return found;
  if (known.size >= KEPT) known.clear();
  const steps = counted(game, world, to);
  known.set(key, steps);
  return steps;
}

/** The cell with a tile of `kind` that is the fewest steps from `from`; `OFF` where none can be got to. */
export function nearestTile(
  game: Game,
  world: World,
  from: number,
  kind: KindId,
): number {
  const seen = new Uint8Array(game.cells);
  const queue = [from];
  seen[from] = 1;
  for (const cell of queue) {
    if (tileAt(world, cell) === kind) return cell;
    for (const [dx, dy] of FOUR_WAYS) {
      const beside = cellBeside(game, cell, dx, dy);
      if (beside === OFF || seen[beside] === 1) continue;
      seen[beside] = 1;
      if (!isShut(game, tileAt(world, beside))) queue.push(beside);
    }
  }
  return OFF;
}

/** Whether nothing shut is between `from` and the cell `across` and `along` from it, the corners of the way there included. */
function isClear(
  game: Game,
  world: World,
  from: number,
  across: number,
  along: number,
): boolean {
  const [stepX, stepY] = [Math.sign(across), Math.sign(along)];
  for (let x = 0; x !== across + stepX; x += stepX) {
    for (let y = 0; y !== along + stepY; y += stepY) {
      const cell = cellBeside(game, from, x, y);
      if (cell === OFF || isShut(game, tileAt(world, cell))) return false;
    }
  }
  return true;
}

/**
 * The cell nearer to where `steps` lead than `from` is, as many of them on as
 * can be gone to in one line, and `far` at the most; `from` where they end.
 */
export function onward(
  game: Game,
  world: World,
  steps: Int16Array,
  from: number,
  far: number,
): number {
  let at = from;
  let [across, along] = [0, 0];
  for (let gone = 0; gone < far; gone += 1) {
    let next = at;
    let [aside, down] = [0, 0];
    for (const [dx, dy] of FOUR_WAYS) {
      const beside = cellBeside(game, at, dx, dy);
      if (beside === OFF) continue;
      if ((steps[beside] ?? NO_WAY) < (steps[next] ?? NO_WAY)) {
        next = beside;
        [aside, down] = [dx, dy];
      }
    }
    if (next === at) break;
    across += aside;
    along += down;
    const isTurned = across !== 0 && along !== 0;
    if (isTurned && !isClear(game, world, from, across, along)) break;
    at = next;
  }
  return at;
}
