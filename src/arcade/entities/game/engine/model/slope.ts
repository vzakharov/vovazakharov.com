import { FOUR_WAYS } from '../../design';
import { cellBeside } from './board';
import type { Game } from './game';
import { AT, whole, type World } from './world';

/** The cell that what is loose in `cell` falls to; `OFF` where that is over the edge. */
export function lowerOf(game: Game, world: World, cell: number): number {
  const down = whole(world, AT.down);
  const [dx, dy] = FOUR_WAYS[(down + 1) % 4] ?? FOUR_WAYS[1];
  return cellBeside(game, cell, dx, dy);
}
