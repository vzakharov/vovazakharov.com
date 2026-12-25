import { lengthOf } from '@/arcade/shared/headings';

import { FOUR_WAYS, isFaller, isToPoint, YOU } from '../../../design';
import { cellBeside, columnOf, gapAcross, gapAlong, OFF, rowOf } from './board';
import type { Game } from './game';
import { heightIn, quarterTo } from './levels';
import { AT, kindOf, PLAYER, real, whole, type World, X, Y } from './world';

/** A step of one cell. */
export type Step = readonly [number, number];

const NOWHERE: Step = [0, 0];

/** The step that `quarter` quarter turns from down is. */
export const stepOf = (quarter: number): Step =>
  FOUR_WAYS[(quarter + 1) % 4] ?? FOUR_WAYS[1];

const isAway = (world: World): boolean => whole(world, AT.down) === 2;

/** How far off `(x, y)` the point is that everything goes to, or from. */
function gapTo(game: Game, world: World, x: number, y: number): Step {
  if (game.design.laws.pull !== 'player') {
    return [game.wide / 2 - x, game.tall / 2 - y];
  }
  // To the middle of the player's cell, so that what comes to it is in it.
  const [px, py] = [real(world, PLAYER, X), real(world, PLAYER, Y)];
  return [
    gapAcross(game, x, Math.floor(px) + 0.5),
    gapAlong(game, y, Math.floor(py) + 0.5),
  ];
}

/**
 * Which way it is down from `(x, y)`, in quarter turns: the one law of where
 * whatever is loose goes, be it a body, a tile or a piece. Null where nowhere
 * is lower.
 */
export function downAt(
  game: Game,
  world: World,
  x: number,
  y: number,
): number | null {
  if (!isToPoint(game.design.laws.pull)) return whole(world, AT.down);
  const [dx, dy] = gapTo(game, world, x, y);
  return quarterTo(dx, dy, isAway(world));
}

/** The way down for what is at `(x, y)` and has been going `quarter`: the same for as long as that leads down. */
export function keptDown(
  game: Game,
  world: World,
  x: number,
  y: number,
  quarter: number,
): number | null {
  if (isToPoint(game.design.laws.pull)) {
    const [dx, dy] = gapTo(game, world, x, y);
    const [sx, sy] = stepOf(quarter);
    const ahead = dx * sx + dy * sy;
    if (isAway(world) ? ahead <= 0 : ahead > 0.5) return quarter;
  }
  return downAt(game, world, x, y);
}

/** The cell that what is loose in `cell` falls to; `OFF` where there is none. */
export function lowerOf(game: Game, world: World, cell: number): number {
  const x = columnOf(game, cell) + 0.5;
  const y = rowOf(game, cell) + 0.5;
  const quarter = downAt(game, world, x, y);
  return quarter === null ? OFF : cellBeside(game, cell, ...stepOf(quarter));
}

/** How high `cell` lies, in cells above the lowest there are. */
export const heightOf = ({ design }: Game, world: World, cell: number) =>
  heightIn(design.board, design.laws.pull, whole(world, AT.down), cell);

/** The way things fall at `body`, as a unit vector; nowhere where nothing pulls. */
export function pullAt(game: Game, world: World, body: number): Step {
  const { laws, control } = game.design;
  if (laws.pull === 'none') return NOWHERE;
  if (control === 'drop' && kindOf(world, body) === YOU) {
    return stepOf(whole(world, AT.way));
  }
  const [x, y] = [real(world, body, X), real(world, body, Y)];
  if (!isToPoint(laws.pull) || isFaller(control)) {
    const quarter = downAt(game, world, x, y);
    return quarter === null ? NOWHERE : stepOf(quarter);
  }
  const [dx, dy] = gapTo(game, world, x, y);
  const far = lengthOf(dx, dy);
  if (far < 0.5) return NOWHERE;
  return isAway(world) ? [-dx / far, -dy / far] : [dx / far, dy / far];
}

/** Turns what is down on by `quarters`; where that is to a point, over. */
export function turnSlope(game: Game, world: World, quarters: 1 | 2): void {
  const by = isToPoint(game.design.laws.pull) ? 2 : quarters;
  world.whole[AT.down] = (whole(world, AT.down) + by) % 4;
}
