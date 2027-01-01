/**
 * How those who are after somebody get to them, and those who run from somebody
 * get away: by the ways that are open, and no two of a kind in one spot. Where
 * each hunter makes for is `posts`', and how a body is moved there `drives`'.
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
  isShutAt,
  kindOf,
  LEFT,
  mark,
  nearest,
  NO_WAY,
  NOBODY,
  OFF,
  placeOf,
  real,
  stepsTo,
  towards,
  whole,
  type World,
} from '../../world';
import { fellowsOf, postOf } from './posts';

/** Whom a body goes to or from. */
export type Bent = { whom: number; isAway: boolean };

/** Whom `body` is after by its `drive`, or runs from; null where there is nobody. Those who chase the player run from them while scared. */
export function bentOf(
  game: Game,
  world: World,
  body: number,
  drive: Drive,
): Bent | null {
  const minded =
    drive.do === 'stalk' || drive.do === 'statue'
      ? YOU
      : drive.do === 'chase' || drive.do === 'flee'
        ? drive.whom
        : null;
  if (minded === null) return null;
  const whom = nearest(game, world, body, minded);
  if (whom === NOBODY) return null;
  if (drive.do === 'flee') {
    const isNear = apart(game, world, body, whom) < drive.within * drive.within;
    return isNear ? { whom, isAway: true } : null;
  }
  const isScared =
    drive.do === 'chase' && minded === YOU && whole(world, AT.scared) > 0;
  return { whom, isAway: isScared };
}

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
 * Which of the ways `out` one who is `bent` sets off by, `back` being the way
 * it came; null to wait for one of its kind that came before it to be out of
 * the way. The first of a kind waits for nobody, so they never all wait.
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
  const goal = isAway ? OFF : postOf(game, world, body, whom);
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
    if (isShutAt(game, world, cell)) return false;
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

/** How one who goes freely after somebody, or from them, does just now. */
export type Hunting = Going & {
  /** The share of its pace it goes at. */
  zeal: number;
  /** Whether it goes round walls. */
  isLed: boolean;
};

/** How `body`, going freely and `bent`, should go now, looking `far` steps ahead round walls. */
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
  const goal = isAway ? OFF : postOf(game, world, body, whom);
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
