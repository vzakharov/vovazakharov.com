import { HEADINGS } from '@/arcade/shared/headings';

import type { Drive } from '../../design';
import { nearest, NOBODY, paceOf, pick } from './bodies';
import type { Game } from './game';
import { gainOf } from './motion';
import { splitOf, standIn } from './sides';
import {
  FUSE,
  HEADING,
  kindOf,
  mark,
  real,
  setMark,
  setReal,
  VX,
  VY,
  type World,
  X,
  Y,
} from './world';

/** How finely a misjudgement is thrown. */
const GUESSES = 99;

/** `at` turned back by both ends of a way from `least` to `most`, as often as it takes. */
function folded(at: number, least: number, most: number): number {
  const span = most - least;
  const turn = (at - least) % (2 * span);
  const gone = turn < 0 ? turn + 2 * span : turn;
  return least + (gone > span ? 2 * span - gone : gone);
}

/** The ticks until something at `from` going `speed`, and gaining `gain` a tick, is at `to`; null where it never is. */
function ticksTo(
  from: number,
  to: number,
  speed: number,
  gain: number,
): number | null {
  if (gain === 0) {
    const ticks = speed === 0 ? -1 : (to - from) / speed;
    return ticks > 0 ? ticks : null;
  }
  const square = speed * speed + 2 * gain * (to - from);
  return square < 0 ? null : (Math.sqrt(square) - speed) / gain;
}

/** How far off its middle `body` still meets `ball`. */
const reachOf = (
  { bodies }: Game,
  world: World,
  body: number,
  ball: number,
): number =>
  (bodies[kindOf(world, body)]?.size ?? 0) +
  (bodies[kindOf(world, ball)]?.size ?? 0);

/**
 * Where along the line that `body` keeps to `ball` will come to it, turned
 * back by the walls on its way; null while it is on its way elsewhere.
 */
function comingAt(
  game: Game,
  world: World,
  body: number,
  ball: number,
): number | null {
  const split = splitOf(game);
  const [along, over] = split === 'edges' ? [Y, X] : [X, Y];
  const [vAlong, vOver] = split === 'edges' ? [VY, VX] : [VX, VY];
  const { size = 0, weight, heavy } = game.bodies[kindOf(world, ball)] ?? {};
  const isFalling = split === 'floor' && heavy === true;
  const ticks = ticksTo(
    real(world, ball, over),
    real(world, body, over) -
      (split === 'floor' ? reachOf(game, world, body, ball) * 0.8 : 0),
    real(world, ball, vOver),
    isFalling ? gainOf(game, weight) : 0,
  );
  if (ticks === null) return null;
  const wall = split === 'ends' ? 0 : 1;
  const span = split === 'edges' ? game.tall : game.wide;
  const at = folded(
    real(world, ball, along) + real(world, ball, vAlong) * ticks,
    wall + size,
    span - wall - size,
  );
  return split === 'floor' && at < game.wide / 2 ? null : at;
}

/**
 * The spot `ball` goes off from as `by` sends it back: from who struck it, or,
 * over a net, from where it will come down somewhere on the other side.
 */
export function struckFrom(
  game: Game,
  world: World,
  by: number,
  ball: number,
): readonly [number, number] {
  const [x, y] = [real(world, by, X), real(world, by, Y)];
  const drive = game.bodies[kindOf(world, by)]?.drive;
  if (drive?.do !== 'rally' || splitOf(game) !== 'floor') return [x, y];
  const kind = kindOf(world, ball);
  const speed = paceOf(game, world, kind);
  const [from, high] = [real(world, ball, X), real(world, ball, Y)];
  const to = 2 + pick(world, Math.floor(game.wide / 2) - 4);
  // What goes up at `speed` is down again after twice the ticks it slows for.
  const gain = gainOf(game, game.bodies[kind]?.weight);
  const across = Math.min(0.7, ((from - to) * gain) / (2 * speed * speed));
  return [from + across, high + Math.sqrt(1 - across * across)];
}

/** Has `body` go along its own side to where what it is there to send back will be. */
export function rally(
  game: Game,
  world: World,
  body: number,
  { whom, errs }: Extract<Drive, { do: 'rally' }>,
  pace: number,
): void {
  const split = splitOf(game);
  const [home, homeRow] = standIn(game, 'theirs');
  const ball = nearest(game, world, body, whom);
  const at = ball === NOBODY ? null : comingAt(game, world, body, ball);
  let to = (split === 'edges' ? homeRow : home) + 0.5;
  if (at === null) {
    setMark(world, body, FUSE, 0);
    // Nothing is on its way: it keeps between its ground and what may yet be.
    if (ball !== NOBODY && split !== 'floor') {
      to = real(world, ball, split === 'edges' ? Y : X);
    }
  } else {
    // It misjudges what comes once, and goes by that until it has been.
    if (mark(world, body, FUSE) === 0) {
      setMark(world, body, FUSE, 1 + pick(world, GUESSES));
    }
    const share = (mark(world, body, FUSE) * 2) / (GUESSES + 1) - 1;
    to = at + share * errs * reachOf(game, world, body, ball);
  }
  if (split === 'floor') to = Math.max(to, game.wide / 2 + 1);
  const gap = to - real(world, body, split === 'edges' ? Y : X);
  const step = Math.sign(gap) * Math.min(pace, Math.abs(gap));
  if (split === 'edges') setReal(world, body, VX, 0);
  if (split === 'ends') setReal(world, body, VY, 0);
  setReal(world, body, split === 'edges' ? VY : VX, step);
  setMark(world, body, HEADING, HEADINGS / (split === 'ends' ? 4 : 2));
}
