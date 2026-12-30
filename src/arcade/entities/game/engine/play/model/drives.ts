import {
  downOf,
  eastOf,
  headingOf,
  HEADINGS,
  lengthOf,
  turnedTowards,
} from '@/arcade/shared/headings';

import type { Body, Drive, KindId } from '../../../design';
import {
  type Bump,
  type Going,
  rally,
  setOff,
  tracedAt,
  vie,
  zealOf,
} from '../../law';
import {
  apart,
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
import {
  type Bent,
  huntFreely,
  huntOf,
  WAY_BACK,
  wayAfter,
  type WayOut,
} from './hunting';

const QUARTER = HEADINGS / 4;
const HALF = HEADINGS / 2;

/** How many steps ahead of itself whoever vies looks, which is what cuts their corners. */
const FORESIGHT = 3;

/** How far they turn in a tick, in headings, as does whoever hunts round walls; and how far one who runs away. */
const VEERS = 3;
const FLIES = 4;

/** How many ticks a beat lasts, where time goes in beats. */
export const BEAT = 9;

/** Whether nobody sets off for another cell this tick, time going in beats. */
export const isOffBeat = ({ design }: Game, world: World): boolean =>
  design.laws.time === 'beat' && whole(world, AT.tick) % BEAT !== 0;

const AIMLESS: Bent = { whom: NOBODY, isAway: false };

/** Whom `body` runs from by its `drive`, if anyone. */
function flightOf(game: Game, world: World, body: number, drive: Drive): Bent {
  if (drive.do !== 'flee') return AIMLESS;
  const whom = nearest(game, world, body, drive.whom);
  if (whom === NOBODY) return AIMLESS;
  const near = apart(game, world, body, whom) < drive.within * drive.within;
  return near ? { whom, isAway: true } : AIMLESS;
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
  const cellAlong = (way: number): number =>
    cellBeside(game, here, Math.round(eastOf(way)), Math.round(downOf(way)));
  const isFree = (way: number): boolean =>
    isOpen(game, world, kind, cellAlong(way));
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
  const out: WayOut[] = [0, 1, 2, 3].flatMap((quarter) => {
    const way = quarter * QUARTER;
    const [dx, dy] = [Math.round(eastOf(way)), Math.round(downOf(way))];
    return isFree(way) ? [{ way, dx, dy, cell: cellAlong(way) }] : [];
  });
  const hunt = huntOf(game, world, body, drive);
  if (hunt !== null && hunt.whom !== NOBODY) {
    return wayAfter(game, world, body, hunt, out, back);
  }
  const { whom } = flightOf(game, world, body, drive);
  const [tx, ty] = whom === NOBODY ? [0, 0] : towards(game, world, body, whom);
  let best: number | null = null;
  let least = Number.POSITIVE_INFINITY;
  for (const { way, dx, dy, cell } of out) {
    let cost = chance(world);
    if (drive.do === 'follow') {
      if (cell !== OFF && tileAt(world, cell) === drive.tile) cost -= 4;
    } else if (whom !== NOBODY) {
      cost = cost * 0.9 - ((tx - dx) * (tx - dx) + (ty - dy) * (ty - dy));
    } else if (way === now) cost -= 0.7;
    if (way === back) cost += whom === NOBODY ? WAY_BACK : 1;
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
  /** Goes as `going` has it, turning no more than `veers`. */
  const goBy = ({ way, isWedged }: Going, share: number, veers: number) => {
    const [dx, dy] = way;
    if (!isWedged) {
      go(turnedTowards(now, headingOf(dx, dy), veers), share);
      return;
    }
    const slide = Math.min(1, (pace * share) / lengthOf(dx, dy));
    setReal(world, body, VX, dx * slide);
    setReal(world, body, VY, dy * slide);
  };
  if (drive.do === 'vie') {
    const going = vie(game, world, body, drive, FORESIGHT);
    if (going !== null) {
      goBy(going, zealOf(game, world, body), VEERS);
      return;
    }
  }
  const hunt = huntOf(game, world, body, drive);
  if (hunt !== null && hunt.whom !== NOBODY) {
    const hunting = huntFreely(game, world, body, hunt, FORESIGHT);
    const veers = hunt.isAway ? FLIES : hunting.isLed ? VEERS : 1;
    goBy(hunting, hunting.share, veers);
    return;
  }
  const { whom } = flightOf(game, world, body, drive);
  if (whom === NOBODY) {
    const wandered = chance(world) < 0.08 ? now + pick(world, 9) - 4 : now;
    go(wandered + HEADINGS, drive.do === 'flee' ? 0.35 : 0.8);
    return;
  }
  const [dx, dy] = towards(game, world, body, whom);
  go(turnedTowards(now, headingOf(-dx, -dy), FLIES));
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
