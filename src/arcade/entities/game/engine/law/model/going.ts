import {
  cellBeside,
  cellOf,
  columnOf,
  type Game,
  gapAcross,
  gapAlong,
  isShut,
  kindOf,
  NO_WAY,
  OFF,
  onward,
  real,
  rowOf,
  stepsTo,
  tileAt,
  type World,
  X,
  Y,
} from '../../world';

/**
 * Where a body should go now, across and down from where it is; and whether it
 * is wedged against a corner, which it gets off by going just that way, however
 * it points.
 */
export type Going = { way: readonly [number, number]; isWedged: boolean };

/**
 * The way back to the middle of its cell for `body`, where a corner of the
 * wall is between some of it and the next one: `own` and `next` are how far
 * the middles of the two are from it. Null where nothing catches it.
 */
function caughtBy(
  game: Game,
  world: World,
  body: number,
  own: readonly [number, number],
  next: readonly [number, number],
): readonly [number, number] | null {
  const here = cellOf(game, world, body);
  const spare = 0.5 - (game.bodies[kindOf(world, body)]?.halfWidth ?? 0);
  const [offX, offY] = own;
  const [stepX, stepY] = [
    Math.round(next[0] - offX),
    Math.round(next[1] - offY),
  ];
  // Past its own cell on the side away from the middle.
  const [asideX, asideY] =
    stepX === 0 ? [-Math.sign(offX), stepY] : [stepX, -Math.sign(offY)];
  const isPast = Math.abs(stepX === 0 ? offX : offY) > spare;
  if (!isPast || (stepX === 0 && stepY === 0)) return null;
  const corner = cellBeside(game, here, asideX, asideY);
  if (corner !== OFF && !isShut(game, tileAt(world, corner))) return null;
  return stepX === 0 ? [offX, 0] : [0, offY];
}

/** How far the middle of `cell` is from `body`, across and down. */
export const gapTo = (
  game: Game,
  world: World,
  body: number,
  cell: number,
): readonly [number, number] => [
  gapAcross(game, real(world, body, X), columnOf(game, cell) + 0.5),
  gapAlong(game, real(world, body, Y), rowOf(game, cell) + 0.5),
];

/**
 * How `body` should go now for the cell `to`, by the ways that are open and
 * looking `far` steps ahead; null where there is no way there.
 */
export function goingTo(
  game: Game,
  world: World,
  body: number,
  to: number,
  far: number,
): Going | null {
  const here = cellOf(game, world, body);
  const steps = stepsTo(game, world, to);
  if (here === OFF || (steps[here] ?? NO_WAY) >= NO_WAY) return null;
  const next = onward(game, world, steps, here, 1);
  const own = gapTo(game, world, body, here);
  const caught = caughtBy(
    game,
    world,
    body,
    own,
    gapTo(game, world, body, next),
  );
  const ahead = onward(game, world, steps, here, far);
  return {
    way: caught ?? gapTo(game, world, body, ahead),
    isWedged: caught !== null,
  };
}
