/**
 * How those who are after somebody go about it together: each hunts the player
 * from a place of its own, by the ways that are open, and no two of a kind
 * settle in one spot. How a body is moved there is `drives`'.
 */
import { downOf, eastOf, HEADINGS, lengthOf } from '@/arcade/shared/headings';

import { type Drive, YOU } from '../../../design';
import { gapTo, type Going, goingTo } from '../../law';
import {
  apart,
  AT,
  cellAt,
  cellBeside,
  cellOf,
  chance,
  type Game,
  HEADING,
  HOST,
  isShut,
  kindOf,
  LEFT,
  mark,
  nearest,
  NO_WAY,
  NOBODY,
  OFF,
  placeOf,
  PLAYER,
  real,
  stepsTo,
  tileAt,
  towards,
  whole,
  type World,
} from '../../world';

/** Whom a body goes to or from, if anyone. */
export type Bent = { whom: number; isAway: boolean };

/** What `body` is after by its `drive`, which it runs from while scared; null for one that hunts nobody. */
export function huntOf(
  game: Game,
  world: World,
  body: number,
  drive: Drive,
): Bent | null {
  if (drive.do === 'stalk' || drive.do === 'statue') {
    return { whom: nearest(game, world, body, YOU), isAway: false };
  }
  if (drive.do !== 'chase') return null;
  const scared = drive.whom === YOU && whole(world, AT.scared) > 0;
  return { whom: nearest(game, world, body, drive.whom), isAway: scared };
}

/** Every other of `body`'s kind that gets about by itself. */
function* fellowsOf(world: World, body: number): Generator<number> {
  const kind = kindOf(world, body);
  for (let other = 1; other < whole(world, AT.bodies); other += 1) {
    if (other === body || kindOf(world, other) !== kind) continue;
    if (mark(world, other, HOST) === 0) yield other;
  }
}

/** How many cells from the player the places they are hunted from lie. */
const POST = 6;

/** How near one who hunts goes straight for them, wherever its place is. */
const CLOSE = 3;

/** The ways to the player's place that hunters come by, in turn. */
const SIDES = 4;

/**
 * Which way from the player `body` hunts them from, by how many of its kind
 * come before it: the first has no such way, and goes for them; then one is
 * ahead of them, one across from the first, and one to the side it is on.
 */
function sideOf(
  game: Game,
  world: World,
  body: number,
): readonly [number, number] | null {
  let [nth, first] = [0, NOBODY];
  for (const other of fellowsOf(world, body)) {
    if (other > body) break;
    if (nth === 0) first = other;
    nth += 1;
  }
  const facing = mark(world, PLAYER, HEADING);
  const [ex, ey] = [eastOf(facing), downOf(facing)];
  switch (nth % SIDES) {
    case 0: {
      return null;
    }
    case 1: {
      return [ex, ey];
    }
    case 2: {
      const [dx, dy] = towards(game, world, first, PLAYER);
      const far = lengthOf(dx, dy);
      return far === 0 ? [-ex, -ey] : [dx / far, dy / far];
    }
    default: {
      const [dx, dy] = towards(game, world, PLAYER, body);
      const side = dy * ex - dx * ey < 0 ? -1 : 1;
      return [-ey * side, ex * side];
    }
  }
}

/**
 * The cell `body` hunts the player from: as far its way as nothing is in
 * between, since one behind a wall can be a long walk off; or their own, once
 * it is close.
 */
function postOf(game: Game, world: World, body: number): number {
  const isClose = apart(game, world, body, PLAYER) < CLOSE * CLOSE;
  const side = isClose ? null : sideOf(game, world, body);
  const own = cellOf(game, world, PLAYER);
  if (side === null) return own;
  const [x, y] = placeOf(world, PLAYER);
  let post = own;
  for (let far = 1; far <= POST; far += 1) {
    const cell = cellAt(game, x + side[0] * far, y + side[1] * far);
    if (cell === OFF || isShut(game, tileAt(world, cell))) break;
    post = cell;
  }
  return post;
}

/** The cell `body` makes for by `bent`. */
const goalOf = (game: Game, world: World, body: number, { whom }: Bent) =>
  whom === PLAYER ? postOf(game, world, body) : cellOf(game, world, whom);

/** Whether `body` goes as the crow flies: walls are nothing to it, or it cannot climb the way round them. */
const goesStraight = (game: Game, world: World, body: number): boolean => {
  const { ghostly, heavy } = game.bodies[kindOf(world, body)] ?? {};
  return ghostly === true || heavy === true;
};

/** The cell `body` has, or is on its way to. */
function cellTakenBy(game: Game, world: World, body: number): number {
  const [x, y] = placeOf(world, body);
  const left = Math.max(0, real(world, body, LEFT));
  const heading = mark(world, body, HEADING);
  return cellAt(game, x + eastOf(heading) * left, y + downOf(heading) * left);
}

/** Who of `body`'s kind has `cell`, unless it comes out of there towards `body`, which goes `way`; `NOBODY` where it is free. */
function holderOf(
  game: Game,
  world: World,
  body: number,
  cell: number,
  way: number,
): number {
  const facing = (way + HEADINGS / 2) % HEADINGS;
  for (const other of fellowsOf(world, body)) {
    if (cellTakenBy(game, world, other) !== cell) continue;
    if (mark(world, other, HEADING) !== facing) return other;
  }
  return NOBODY;
}

/** What a cell of another's costs, in steps: more than a way as short, and less than a way round. */
const HELD = 1.5;

/** What it costs to go back the way it came, which is for a dead end, or it would dither in a corridor. */
export const WAY_BACK = 1000;

/** The step across and down from one cell to the next by the heading `way`. */
export const stepBy = (way: number): readonly [number, number] => [
  Math.round(eastOf(way)),
  Math.round(downOf(way)),
];

/**
 * Which of the ways `out` one who is after `bent` sets off by, `back` being the
 * way it came; null to wait for one of its kind that came before it to be out
 * of the way. The first of a kind waits for nobody, so they never all wait.
 */
export function wayAfter(
  game: Game,
  world: World,
  body: number,
  bent: Bent,
  out: readonly number[],
  back: number,
): number | null {
  const { whom, isAway } = bent;
  const here = cellOf(game, world, body);
  const goal = isAway ? OFF : goalOf(game, world, body, bent);
  const steps =
    goal === OFF || goesStraight(game, world, body)
      ? null
      : stepsTo(game, world, goal);
  const isLed = steps !== null && (steps[here] ?? NO_WAY) < NO_WAY;
  const [tx, ty] =
    goal === OFF
      ? towards(game, world, body, whom)
      : gapTo(game, world, body, goal);
  let best: { way: number; holder: number } | null = null;
  let least = Number.POSITIVE_INFINITY;
  for (const way of out) {
    const [dx, dy] = stepBy(way);
    const cell = cellBeside(game, here, dx, dy);
    const far = isLed
      ? (steps[cell] ?? NO_WAY)
      : (tx - dx) * (tx - dx) + (ty - dy) * (ty - dy);
    const holder = holderOf(game, world, body, cell, way);
    const cost =
      chance(world) * 0.9 +
      (isAway ? -far : far) +
      (holder === NOBODY ? 0 : HELD) +
      (way === back ? (isAway ? 1 : WAY_BACK) : 0);
    if (cost >= least) continue;
    least = cost;
    best = { way, holder };
  }
  if (best === null) return null;
  const waits = best.holder !== NOBODY && best.holder < body;
  return waits ? null : best.way;
}

/** Whether nothing shut is on the line from `body` to what is `(dx, dy)` from it. */
function isInSight(
  game: Game,
  world: World,
  body: number,
  dx: number,
  dy: number,
): boolean {
  const [x, y] = placeOf(world, body);
  const looks = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) * 3);
  for (let n = 1; n < looks; n += 1) {
    const cell = cellAt(game, x + (dx * n) / looks, y + (dy * n) / looks);
    if (cell === OFF || isShut(game, tileAt(world, cell))) return false;
  }
  return true;
}

/** How near two of a kind who go freely part, in cells, and how hard, beside the pull of what they are after. */
const ROOM = 1.5;
const SHOVE = 1.6;

/** How fast one goes, beside its pace, while one of its kind that came before it is as near. */
const YIELDS = 0.75;

/** How `body` is pushed by those of its kind near it, and whether it is to let one go first. */
function pushOn(
  game: Game,
  world: World,
  body: number,
): { push: readonly [number, number]; isYielding: boolean } {
  let [px, py, isYielding] = [0, 0, false];
  for (const other of fellowsOf(world, body)) {
    const [dx, dy] = towards(game, world, other, body);
    const far = lengthOf(dx, dy);
    if (far >= ROOM) continue;
    // Two in the very same spot leave it each a way of its own.
    const [ux, uy] =
      far < 0.01
        ? [eastOf(body * 11), downOf(body * 11)]
        : [dx / far, dy / far];
    const force = SHOVE * (1 - far / ROOM);
    [px, py] = [px + ux * force, py + uy * force];
    isYielding ||= other < body;
  }
  return { push: [px, py], isYielding };
}

/** How one who goes freely hunts just now: which way, with how much zeal, a share of its pace, and whether it is by a way round walls. */
export type Hunting = Going & { zeal: number; isLed: boolean };

/** How `body`, going freely after `bent`, should go now, looking `far` steps ahead round walls. */
export function huntFreely(
  game: Game,
  world: World,
  body: number,
  bent: Bent,
  far: number,
): Hunting {
  const { whom, isAway } = bent;
  const { push, isYielding } = pushOn(game, world, body);
  const zeal = isYielding ? YIELDS : 1;
  const straight = towards(game, world, body, whom);
  const pushed = ([dx, dy]: readonly [number, number]) => {
    const along = Math.max(lengthOf(dx, dy), 0.01) * (isAway ? -1 : 1);
    return [dx / along + push[0], dy / along + push[1]] as const;
  };
  const goal = isAway ? OFF : goalOf(game, world, body, bent);
  const isThere = goal === OFF || goal === cellOf(game, world, whom);
  const way = isThere ? straight : gapTo(game, world, body, goal);
  const isFree =
    isAway ||
    goal === OFF ||
    goesStraight(game, world, body) ||
    isInSight(game, world, body, ...way);
  const going = isFree ? null : goingTo(game, world, body, goal, far);
  if (going === null) {
    return { way: pushed(way), isWedged: false, zeal, isLed: false };
  }
  const { isWedged } = going;
  return {
    way: isWedged ? going.way : pushed(going.way),
    isWedged,
    zeal,
    isLed: true,
  };
}
