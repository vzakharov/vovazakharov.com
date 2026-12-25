import { FOUR_WAYS, type KindId } from '../../../design';
import { cellBeside, isShut, OFF } from './board';
import type { Game } from './game';
import { AT, tileAt, whole, type World } from './world';

/** How many steps a cell is from anywhere it cannot be got to from. */
export const NO_WAY = 9999;

/** How many cells' steps are kept for a game before all are counted anew. */
const KEPT = 400;

/** The steps from everywhere to a cell, by the walls and the cell, for each game somebody asks of. */
const kept = new WeakMap<Game, Map<string, Int16Array>>();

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
  const known = kept.get(game) ?? new Map<string, Int16Array>();
  if (known.size >= KEPT) known.clear();
  kept.set(game, known);
  const key = `${String(whole(world, AT.walls))}/${String(to)}`;
  const steps = known.get(key) ?? counted(game, world, to);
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

/** The cell so many steps nearer to where `steps` lead than `from` is, or where they end. */
export function onward(
  game: Game,
  steps: Int16Array,
  from: number,
  far: number,
): number {
  let at = from;
  for (let gone = 0; gone < far; gone += 1) {
    let next = at;
    for (const [dx, dy] of FOUR_WAYS) {
      const beside = cellBeside(game, at, dx, dy);
      if (beside === OFF) continue;
      if ((steps[beside] ?? NO_WAY) < (steps[next] ?? NO_WAY)) next = beside;
    }
    if (next === at) break;
    at = next;
  }
  return at;
}
