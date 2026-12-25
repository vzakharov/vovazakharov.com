import { chanceAt } from '@/arcade/shared/chance';
import { downOf, eastOf, HEADINGS } from '@/arcade/shared/headings';

import { type KindId, TICKS, YOU } from '../../../design';
import { cellAt, gapAcross, gapAlong } from './board';
import type { Game } from './game';
import {
  AT,
  FUSE,
  HEADING,
  HOST,
  HUE,
  KIND,
  kindOf,
  mark,
  MARKS,
  MOST_BODIES,
  PLAYER,
  real,
  REALS,
  setMark,
  setReal,
  VX,
  VY,
  whole,
  type World,
  X,
  Y,
} from './world';

export const NOBODY = -1;

export const placeOf = (
  world: World,
  body: number,
): readonly [number, number] => [real(world, body, X), real(world, body, Y)];

export const cellOf = (game: Game, world: World, body: number): number =>
  cellAt(game, real(world, body, X), real(world, body, Y));

/** How far to the right and how far down `other` is from `body`, the shorter way round. */
export const towards = (
  game: Game,
  world: World,
  body: number,
  other: number,
): readonly [number, number] => [
  gapAcross(game, real(world, body, X), real(world, other, X)),
  gapAlong(game, real(world, body, Y), real(world, other, Y)),
];

/** Has `body` face `heading` and go that way at `speed`. */
export function send(
  world: World,
  body: number,
  heading: number,
  speed: number,
): void {
  setMark(world, body, HEADING, heading);
  setReal(world, body, VX, eastOf(heading) * speed);
  setReal(world, body, VY, downOf(heading) * speed);
}

/** The next draw on [0, 1) of the world's own chance. */
export function chance(world: World): number {
  const nth = whole(world, AT.draws);
  world.whole[AT.draws] = nth + 1;
  return chanceAt(whole(world, AT.seed), nth);
}

/** The next whole number below `below`. */
export const pick = (world: World, below: number): number =>
  Math.floor(chance(world) * below);

/** Whether bodies of `kind` go for what the player goes for. */
export const isVying = ({ bodies }: Game, kind: KindId): boolean =>
  bodies[kind]?.drive.do === 'vie';

/** The most who vie with the player at once. */
const MOST_VYING = 7;

/** How much slower than all the rest those who vie grow faster: they are to be beaten in every round. */
const VYING_GAIN = 0.3;

/**
 * How far one of `kind` goes in a tick of this round; what the player does not
 * set the pace of goes faster in each.
 */
export function paceOf(game: Game, world: World, kind: KindId): number {
  const { bodies, design } = game;
  const speed = (bodies[kind]?.speed ?? 0) / TICKS;
  const role = bodies[kind]?.role;
  const isOwn = role === 'you' && design.control !== 'drop';
  if (isOwn || role === 'shot') return speed;
  const gain = isVying(game, kind) ? VYING_GAIN : 1;
  const rounds = (whole(world, AT.round) - 1) * gain;
  return speed * Math.min(2, 1 + design.quickens * rounds);
}

/** How many hues bodies of `kind` come in by turns. */
function huesOf(game: Game, kind: KindId): number {
  const { aim } = game.design;
  // Of an aim that is an order, a body's hue is its place in it.
  if (aim.want === 'order' && aim.of === kind) return aim.count;
  // Of those who vie, no two are alike.
  return isVying(game, kind) ? MOST_VYING : 2;
}

/**
 * Brings one of `kind` in at `(x, y)`, going along `heading`, or some way of
 * its own where none is given. Returns the body, or `NOBODY` where the world
 * is full.
 */
export function bring(
  game: Game,
  world: World,
  kind: KindId,
  x: number,
  y: number,
  heading?: number,
): number {
  let body = kind === YOU ? PLAYER : PLAYER + 1;
  while (body < MOST_BODIES && mark(world, body, KIND) !== 0) body += 1;
  if (body >= MOST_BODIES) return NOBODY;
  const { gait, fuse = 0 } = game.bodies[kind] ?? {};
  world.reals.fill(0, body * REALS, (body + 1) * REALS);
  world.marks.fill(0, body * MARKS, (body + 1) * MARKS);
  const quarter = HEADINGS / 4;
  const way =
    heading ??
    (gait === 'cells'
      ? pick(world, 4) * quarter
      : // Never quite along an axis, which would drift to and fro for ever.
        pick(world, 4) * quarter + 2 + pick(world, quarter - 3));
  setReal(world, body, X, x);
  setReal(world, body, Y, y);
  setMark(world, body, KIND, kind + 1);
  if (gait === 'free') send(world, body, way, paceOf(game, world, kind));
  else setMark(world, body, HEADING, way);
  setMark(world, body, FUSE, fuse);
  const counts = AT.counts + kind;
  setMark(world, body, HUE, whole(world, counts) % huesOf(game, kind));
  world.whole[counts] = whole(world, counts) + 1;
  world.whole[AT.bodies] = Math.max(whole(world, AT.bodies), body + 1);
  return body;
}

/** Drops what `body` was taking along. */
export function letGo(world: World, body: number): number {
  let dropped = 0;
  for (let rider = 0; rider < whole(world, AT.bodies); rider += 1) {
    if (mark(world, rider, HOST) !== body + 1) continue;
    setMark(world, rider, HOST, 0);
    dropped += 1;
  }
  return dropped;
}

/** Takes `body` out of the world. */
export function remove(game: Game, world: World, body: number): void {
  const kind = kindOf(world, body);
  if (kind < 0) return;
  letGo(world, body);
  setMark(world, body, KIND, 0);
  const counts = AT.counts + kind;
  world.whole[counts] = whole(world, counts) - 1;
  const again = game.bodies[kind]?.stock.again ?? 0;
  if (again > 0 && whole(world, AT.due + kind) === 0) {
    world.whole[AT.due + kind] = whole(world, AT.tick) + again;
  }
}

/** Takes every body of `kind` out of the world. */
export function removeAll(game: Game, world: World, kind: KindId): void {
  for (let body = 0; body < whole(world, AT.bodies); body += 1) {
    if (kindOf(world, body) === kind) remove(game, world, body);
  }
}

/** How far apart two bodies are, squared. */
export function apart(
  game: Game,
  world: World,
  one: number,
  other: number,
): number {
  const [dx, dy] = towards(game, world, one, other);
  return dx * dx + dy * dy;
}

/** The body of `kind` nearest `body`, itself aside; `NOBODY` where there is none. */
export function nearest(
  game: Game,
  world: World,
  body: number,
  kind: KindId,
): number {
  if (kind === YOU) {
    return kindOf(world, PLAYER) === YOU && body !== PLAYER ? PLAYER : NOBODY;
  }
  let best = NOBODY;
  let least = Number.POSITIVE_INFINITY;
  for (let other = 0; other < whole(world, AT.bodies); other += 1) {
    if (other === body || kindOf(world, other) !== kind) continue;
    const distance = apart(game, world, body, other);
    if (distance < least) {
      least = distance;
      best = other;
    }
  }
  return best;
}
