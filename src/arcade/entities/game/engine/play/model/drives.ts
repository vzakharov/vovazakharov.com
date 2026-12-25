import {
  downOf,
  eastOf,
  headingOf,
  HEADINGS,
  lengthOf,
  turnedTowards,
} from '@/arcade/shared/headings';

import { type Body, type Drive, type KindId, YOU } from '../../../design';
import { type Bump, rally, setOff, tracedAt, vie, zealOf } from '../../law';
import {
  AT,
  cellBeside,
  cellOf,
  chance,
  type Game,
  HEADING,
  isOpen,
  isPlayerIn,
  kindOf,
  LEFT,
  mark,
  nearest,
  NOBODY,
  OFF,
  paceOf,
  pick,
  PLAYER,
  pullAt,
  real,
  send,
  setMark,
  setReal,
  stickOf,
  type Tell,
  tileAt,
  towards,
  VX,
  VY,
  whole,
  type World,
  X,
  Y,
} from '../../world';

const QUARTER = HEADINGS / 4;
const HALF = HEADINGS / 2;

/** How many steps ahead of itself whoever vies looks, which is what cuts their corners. */
const FORESIGHT = 3;

/** How far they turn in a tick, in headings. */
const VEERS = 3;

/** How many ticks a beat lasts, where time goes in beats. */
export const BEAT = 9;

/** Whether nobody sets off for another cell this tick, time going in beats. */
export const isOffBeat = ({ design }: Game, world: World): boolean =>
  design.laws.time === 'beat' && whole(world, AT.tick) % BEAT !== 0;

/** What a drive makes of a body this tick: whom it goes to or from, if anyone. */
type Bent = { whom: number; isAway: boolean };

const AIMLESS: Bent = { whom: NOBODY, isAway: false };

function bentOf(game: Game, world: World, body: number, drive: Drive): Bent {
  if (drive.do === 'chase') {
    const target = nearest(game, world, body, drive.whom);
    const scared = drive.whom === YOU && whole(world, AT.scared) > 0;
    return { whom: target, isAway: scared };
  }
  if (drive.do === 'stalk' || drive.do === 'statue') {
    return { whom: nearest(game, world, body, YOU), isAway: false };
  }
  if (drive.do !== 'flee') return AIMLESS;
  const target = nearest(game, world, body, drive.whom);
  if (target === NOBODY) return AIMLESS;
  const [dx, dy] = towards(game, world, body, target);
  const near = dx * dx + dy * dy < drive.within * drive.within;
  return near ? { whom: target, isAway: true } : AIMLESS;
}

/** Whether the player has `body` in the half they face. */
function isSeen(game: Game, world: World, body: number): boolean {
  if (!isPlayerIn(world)) return false;
  const [dx, dy] = towards(game, world, PLAYER, body);
  const facing = mark(world, PLAYER, HEADING);
  return dx * eastOf(facing) + dy * downOf(facing) > 0;
}

/** Whether `body` keeps still this tick for what the player is doing. */
export function isHeldBy(
  game: Game,
  world: World,
  body: number,
  drive: Drive,
): boolean {
  if (drive.do === 'statue') return whole(world, AT.moved) === 0;
  return drive.do === 'stalk' && isSeen(game, world, body);
}

/** The heading for a body in the middle of a cell to set off along, or null to stay. */
function wayInCells(
  game: Game,
  world: World,
  body: number,
  drive: Drive,
): number | null {
  if (drive.do === 'still') return null;
  if (drive.do === 'mimic') {
    const [sx, sy] = stickOf(world);
    if (sx === 0 && sy === 0) return null;
    return headingOf(sx * drive.sign, sx === 0 ? sy * drive.sign : 0);
  }
  const kind = kindOf(world, body);
  const here = cellOf(game, world, body);
  if (here === OFF) return null;
  const now = Math.round(mark(world, body, HEADING) / QUARTER) * QUARTER;
  const back = (now + HALF) % HEADINGS;
  const isFree = (way: number): boolean =>
    isOpen(
      game,
      world,
      kind,
      cellBeside(game, here, Math.round(eastOf(way)), Math.round(downOf(way))),
    );
  if (drive.do === 'stream') return drive.way === 'down' ? QUARTER : now;
  if (drive.do === 'patrol' || drive.do === 'drift') {
    if (isFree(now)) return now;
    if (drive.do === 'drift') return isFree(back) ? back : null;
  }
  if (drive.do === 'vie') {
    const going = vie(game, world, body, drive, 1);
    if (going !== null) {
      const [dx, dy] = going.way;
      return dx === 0 && dy === 0 ? null : headingOf(dx, dy);
    }
  }
  const { whom, isAway } = bentOf(game, world, body, drive);
  const [tx, ty] = whom === NOBODY ? [0, 0] : towards(game, world, body, whom);
  let best: number | null = null;
  let least = Number.POSITIVE_INFINITY;
  for (let quarter = 0; quarter < 4; quarter += 1) {
    const way = quarter * QUARTER;
    if (!isFree(way)) continue;
    const dx = Math.round(eastOf(way));
    const dy = Math.round(downOf(way));
    let cost = chance(world);
    if (drive.do === 'follow') {
      const next = cellBeside(game, here, dx, dy);
      if (next !== OFF && tileAt(world, next) === drive.tile) cost -= 4;
    } else if (whom !== NOBODY) {
      const far = (tx - dx) * (tx - dx) + (ty - dy) * (ty - dy);
      cost = cost * 0.9 + (isAway ? -far : far);
    } else if (way === now) cost -= 0.7;
    // Back the way it came is for a dead end, or it would dither in a corridor.
    if (way === back) cost += isAway ? 1 : 1000;
    if (cost < least) {
      least = cost;
      best = way;
    }
  }
  return best;
}

/** Turns a free body's velocity to `heading` at `pace`, leaving a heavy one's fall alone. */
function steer(
  game: Game,
  world: World,
  body: number,
  heading: number,
  pace: number,
  heavy: boolean,
): void {
  if (!heavy) {
    send(world, body, heading, pace);
    return;
  }
  setMark(world, body, HEADING, heading);
  const vx = eastOf(heading) * pace;
  const vy = downOf(heading) * pace;
  const [px, py] = pullAt(game, world, body);
  const falls = real(world, body, VX) * px + real(world, body, VY) * py;
  const along = vx * -py + vy * px;
  const side = Math.sign(along) * pace;
  setReal(world, body, VX, px * falls - py * side);
  setReal(world, body, VY, py * falls + px * side);
}

function driveFree(
  game: Game,
  world: World,
  body: number,
  { drive, heavy }: Body,
  pace: number,
): void {
  const now = mark(world, body, HEADING);
  const go = (heading: number, share = 1): void => {
    steer(game, world, body, heading, pace * share, heavy);
  };
  if (drive.do === 'still') {
    if (!heavy) go(now, 0);
    return;
  }
  if (drive.do === 'drift') return;
  if (drive.do === 'mimic') {
    const [sx, sy] = stickOf(world);
    const still = sx === 0 && sy === 0;
    go(
      still ? now : headingOf(sx * drive.sign, sy * drive.sign),
      Number(!still),
    );
    return;
  }
  if (drive.do === 'march') {
    const down = whole(world, AT.descent) > 0;
    setReal(world, body, VX, down ? 0 : whole(world, AT.march) * pace);
    setReal(world, body, VY, down ? pace : 0);
    return;
  }
  if (drive.do === 'stream') {
    if (drive.way === 'down') go(QUARTER);
    else go(eastOf(now) >= 0 ? 0 : HALF);
    return;
  }
  if (drive.do === 'circle') {
    const centre = nearest(game, world, body, drive.whom);
    if (centre === NOBODY) return;
    const [dx, dy] = towards(game, world, body, centre);
    const far = lengthOf(dx, dy);
    const lean = Math.max(-6, Math.min(6, (far - drive.reach) * 3));
    go(headingOf(-dy, dx) + Math.round(-lean) + HEADINGS);
    return;
  }
  if (drive.do === 'vie') {
    const going = vie(game, world, body, drive, FORESIGHT);
    if (going !== null) {
      const [dx, dy] = going.way;
      const share = zealOf(game, world, body);
      if (going.isCaught) {
        const slide = Math.min(1, (pace * share) / lengthOf(dx, dy));
        setReal(world, body, VX, dx * slide);
        setReal(world, body, VY, dy * slide);
        return;
      }
      go(turnedTowards(now, headingOf(dx, dy), VEERS), share);
      return;
    }
  }
  const { whom, isAway } = bentOf(game, world, body, drive);
  if (whom === NOBODY) {
    const wandered = chance(world) < 0.08 ? now + pick(world, 9) - 4 : now;
    go(wandered + HEADINGS, drive.do === 'flee' ? 0.35 : 0.8);
    return;
  }
  const [dx, dy] = towards(game, world, body, whom);
  const wanted = headingOf(isAway ? -dx : dx, isAway ? -dy : dy);
  go(turnedTowards(now, wanted, isAway ? 4 : 1));
}

/** Has `body` do as its kind does, for this tick. */
export function driveOn(
  game: Game,
  world: World,
  body: number,
  tell: Tell,
  bump: Bump,
): void {
  const kind: KindId = kindOf(world, body);
  const shape = game.bodies[kind];
  if (shape === null || shape === undefined) return;
  if (shape.drive.do === 'echo') {
    const [x, y] = tracedAt(world, shape.drive.delay);
    const known = whole(world, AT.tick) > shape.drive.delay + 2;
    setReal(world, body, VX, known ? x - real(world, body, X) : 0);
    setReal(world, body, VY, known ? y - real(world, body, Y) : 0);
    return;
  }
  const pace = isHeldBy(game, world, body, shape.drive)
    ? 0
    : paceOf(game, world, kind);
  if (shape.drive.do === 'rally') {
    rally(game, world, body, shape.drive, pace);
    return;
  }
  if (shape.gait === 'free') {
    driveFree(game, world, body, shape, pace);
    return;
  }
  if (real(world, body, LEFT) > 0 || pace === 0) return;
  if (isOffBeat(game, world)) return;
  const way = wayInCells(game, world, body, shape.drive);
  if (way !== null) setOff(game, world, body, way, tell, bump);
}

/** Turns the ranks round, and a row down, when one of them is at the edge. */
export function marshal(game: Game, world: World): void {
  const descent = whole(world, AT.descent);
  if (descent > 0) {
    world.whole[AT.descent] = descent - 1;
    return;
  }
  const way = whole(world, AT.march);
  for (let body = 1; body < whole(world, AT.bodies); body += 1) {
    const shape = game.bodies[kindOf(world, body)];
    if (shape?.drive.do !== 'march') continue;
    const x = real(world, body, X);
    if (way > 0 ? x > game.wide - 1.6 : x < 1.6) {
      world.whole[AT.march] = -way;
      // Down by about three quarters of a cell, however fast they are.
      const pace = paceOf(game, world, kindOf(world, body));
      world.whole[AT.descent] = Math.max(1, Math.round(0.75 / pace));
      return;
    }
  }
}
