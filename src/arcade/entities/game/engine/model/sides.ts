import { columnOf, rowOf } from './board';
import type { Game } from './game';

/** The two sides of a board that is played across. */
export type Side = 'ours' | 'theirs';

/**
 * How a board is split between them: the floor in two where things fall, and
 * otherwise an end for each, below and above for one who goes along the
 * bottom, left and right for anybody else.
 */
type Split = 'floor' | 'ends' | 'edges';

export const splitOf = ({ design }: Game): Split => {
  if (design.laws.pull === 'down') return 'floor';
  return design.control === 'rail' ? 'ends' : 'edges';
};

/** Whether `cell` is of the ground that `side` is to keep the ball off. */
export function isGroundOf(game: Game, side: Side, cell: number): boolean {
  const { wide, tall } = game;
  const [x, y] = [columnOf(game, cell), rowOf(game, cell)];
  const isOurs = side === 'ours';
  const split = splitOf(game);
  if (split === 'edges') return x === (isOurs ? 0 : wide - 1);
  if (split === 'ends') return y === (isOurs ? tall - 1 : 0);
  // What parts the halves is nobody's.
  const middle = Math.floor(wide / 2);
  return y === tall - 1 && (isOurs ? x < middle : x > middle);
}

/** The column and the row that whoever keeps `side` comes in at. */
export function standIn(game: Game, side: Side): readonly [number, number] {
  const { wide, tall } = game;
  const isOurs = side === 'ours';
  const split = splitOf(game);
  if (split === 'ends') return [Math.floor(wide / 2), isOurs ? tall - 1 : 0];
  if (split === 'edges') return [isOurs ? 1 : wide - 2, Math.floor(tall / 2)];
  const inside = Math.floor(wide / 4);
  return [isOurs ? inside : wide - 1 - inside, tall - 2];
}
