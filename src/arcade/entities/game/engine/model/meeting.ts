import {
  downOf,
  eastOf,
  headingOf,
  HEADINGS,
  lengthOf,
} from '@/arcade/shared/headings';

import {
  type Effect,
  type KindId,
  NOTHING,
  type Rule,
  TICKS,
  type Which,
  YOU,
} from '../../design';
import { cellAt, gapAcross, gapAlong, lay, OFF, rowOf } from './board';
import { apart, bring, NOBODY, pick, remove } from './bodies';
import { ridersOf } from './carrying';
import type { Game, Tell } from './game';
import { pullAt } from './motion';
import { bringIn } from './places';
import {
  AT,
  HEADING,
  HOST,
  HUE,
  HUSH,
  kindOf,
  LEFT,
  mark,
  METER,
  MOST_KINDS,
  MX,
  MY,
  PLAYER,
  real,
  setMark,
  setReal,
  STUN,
  tileAt,
  VX,
  VY,
  whole,
  type World,
  X,
  Y,
} from './world';

/** How many ticks two that met and both live leave each other alone. */
const HUSHED = 10;

/** One meeting: `a` a body, and `b` a body, or, that being `NOBODY`, the tile in `cell`. */
type Meeting = { a: number; b: number; cell: number };

/** The kind of what `b` is, as the meeting finds it. */
const other = (world: World, { b, cell }: Meeting): KindId =>
  b === NOBODY ? tileAt(world, cell) : kindOf(world, b);

const spot = (
  game: Game,
  world: World,
  { a, b, cell }: Meeting,
  which: Which,
): readonly [number, number] =>
  which === 'b' && b === NOBODY
    ? [(cell % game.wide) + 0.5, rowOf(game, cell) + 0.5]
    : [
        real(world, which === 'a' ? a : b, X),
        real(world, which === 'a' ? a : b, Y),
      ];

/** Costs the player a life, and the game where it was the last. */
export function die(game: Game, world: World, tell: Tell): void {
  if (whole(world, AT.safe) > 0 || kindOf(world, PLAYER) !== YOU) return;
  tell('die', YOU, real(world, PLAYER, X), real(world, PLAYER, Y));
  remove(game, world, PLAYER);
  world.whole[AT.lives] = whole(world, AT.lives) - 1;
  world.whole[AT.away] = TICKS;
  world.whole[AT.peg] = 0;
}

function meets(
  game: Game,
  world: World,
  { terms }: Rule,
  meeting: Meeting,
): boolean {
  const { a, b } = meeting;
  if (terms === 'any') return true;
  if (terms === 'dashing') return whole(world, AT.dash) > 0;
  if (terms === 'same-hue' || terms === 'other-hue') {
    const same = b !== NOBODY && mark(world, a, HUE) === mark(world, b, HUE);
    return same === (terms === 'same-hue');
  }
  const [bx, by] = spot(game, world, meeting, 'b');
  const dx = gapAcross(game, real(world, a, X), bx);
  const dy = gapAlong(game, real(world, a, Y), by);
  if (terms === 'above') {
    const [px, py] = pullAt(game, world, a);
    const falling = real(world, a, MX) * px + real(world, a, MY) * py;
    return dx * px + dy * py > 0.25 && falling > 0;
  }
  if (b === NOBODY) return false;
  const facing = mark(world, b, HEADING);
  return dx * eastOf(facing) + dy * downOf(facing) > 0.2;
}

/** Ends what is `to` of the meeting. */
function end(
  game: Game,
  world: World,
  meeting: Meeting,
  to: Which,
  tell: Tell,
): void {
  const { a, b, cell } = meeting;
  const [x, y] = spot(game, world, meeting, to);
  if (to === 'b' && b === NOBODY) {
    tell('end', tileAt(world, cell), x, y);
    lay(game, world, cell, NOTHING);
    return;
  }
  const body = to === 'a' ? a : b;
  if (body === PLAYER) {
    die(game, world, tell);
    return;
  }
  tell('end', kindOf(world, body), x, y);
  remove(game, world, body);
}

function turn(
  game: Game,
  world: World,
  meeting: Meeting,
  { to, into }: Extract<Effect, { do: 'turn' }>,
  tell: Tell,
): void {
  const { a, b, cell } = meeting;
  const [x, y] = spot(game, world, meeting, to);
  tell('turn', into, x, y);
  const at = to === 'b' && b === NOBODY ? cell : cellAt(game, x, y);
  if (to === 'a' || b !== NOBODY) {
    const body = to === 'a' ? a : b;
    const heading = mark(world, body, HEADING);
    remove(game, world, body);
    if (game.bodies[into] !== null) {
      const turned = bring(game, world, into, x, y, heading);
      if (turned !== NOBODY) {
        setReal(world, turned, LEFT, real(world, body, LEFT));
        setMark(world, turned, HUSH, HUSHED);
      }
      return;
    }
  }
  if (at === OFF) return;
  if (game.tiles[into] === null) {
    lay(game, world, at, NOTHING);
    bring(game, world, into, x, y);
  } else {
    lay(game, world, at, into);
  }
}

/** Sends `body` away from `(x, y)`; a body of the cells turns back. */
function fling(
  game: Game,
  world: World,
  body: number,
  x: number,
  y: number,
  speed: number,
): void {
  if (body === NOBODY) return;
  const dx = -gapAcross(game, real(world, body, X), x);
  const dy = -gapAlong(game, real(world, body, Y), y);
  const heading = headingOf(dx, dy);
  if (game.bodies[kindOf(world, body)]?.gait === 'cells') {
    const left = real(world, body, LEFT);
    if (left <= 0) return;
    const now = mark(world, body, HEADING);
    setMark(world, body, HEADING, (now + HEADINGS / 2) % HEADINGS);
    setReal(world, body, LEFT, 1 - left);
    return;
  }
  setMark(world, body, HEADING, heading);
  setReal(world, body, VX, eastOf(heading) * speed);
  setReal(world, body, VY, downOf(heading) * speed);
}

const speedOf = (world: World, body: number): number => {
  const vx = real(world, body, VX);
  const vy = real(world, body, VY);
  return lengthOf(vx, vy);
};

function apply(
  game: Game,
  world: World,
  effect: Effect,
  meeting: Meeting,
  tell: Tell,
): void {
  const { a, b, cell } = meeting;
  const [x, y] = spot(game, world, meeting, 'b');
  switch (effect.do) {
    case 'end': {
      end(game, world, meeting, effect.to, tell);
      return;
    }
    case 'turn': {
      turn(game, world, meeting, effect, tell);
      return;
    }
    case 'bring': {
      for (let n = 0; n < effect.count; n += 1) {
        if (effect.at === 'here') bring(game, world, effect.kind, x, y);
        else bringIn(game, world, effect.kind);
      }
      tell('bring', effect.kind, x, y);
      return;
    }
    case 'score': {
      world.whole[AT.score] =
        whole(world, AT.score) + effect.points * whole(world, AT.round);
      tell('score', other(world, meeting), x, y);
      return;
    }
    case 'cost': {
      world.whole[AT.safe] = 0;
      die(game, world, tell);
      return;
    }
    case 'grow': {
      world.whole[AT.tail] = whole(world, AT.tail) + 1;
      return;
    }
    case 'tally': {
      const { aim } = game.design;
      if (aim.want === 'order' && b !== NOBODY) {
        const isNext = mark(world, b, HUE) === whole(world, AT.next);
        // Standing on the one just met is not meeting it out of turn.
        if (mark(world, b, HUE) === whole(world, AT.next) - 1) return;
        world.whole[AT.next] = isNext ? whole(world, AT.next) + 1 : 0;
        tell(isNext ? 'tally' : 'stun', aim.of, x, y);
        return;
      }
      world.whole[AT.tally] = whole(world, AT.tally) + 1;
      tell('tally', other(world, meeting), x, y);
      return;
    }
    case 'meter': {
      const full = game.design.meter?.full ?? 0;
      const now = world.fraction[METER] ?? 0;
      world.fraction[METER] = Math.max(0, Math.min(full, now + effect.by));
      tell('fill', other(world, meeting), x, y);
      return;
    }
    case 'fling': {
      const [fx, fy] = spot(
        game,
        world,
        meeting,
        effect.to === 'a' ? 'b' : 'a',
      );
      fling(game, world, effect.to === 'a' ? a : b, fx, fy, 0.35);
      tell('fling', kindOf(world, a), x, y);
      return;
    }
    case 'bounce': {
      const struck = effect.to === 'a' ? a : b;
      const [fx, fy] = spot(
        game,
        world,
        meeting,
        effect.to === 'a' ? 'b' : 'a',
      );
      const speed = struck === NOBODY ? 0 : speedOf(world, struck);
      fling(game, world, struck, fx, fy, speed);
      tell('bounce', kindOf(world, a), x, y);
      return;
    }
    case 'warp': {
      const body = effect.to === 'a' ? a : b;
      if (body === NOBODY) return;
      const to = pick(world, game.cells);
      setReal(world, body, X, (to % game.wide) + 0.5);
      setReal(world, body, Y, rowOf(game, to) + 0.5);
      setReal(world, body, LEFT, 0);
      tell('warp', kindOf(world, body), x, y);
      return;
    }
    case 'take': {
      if (b === NOBODY || mark(world, b, HOST) !== 0) return;
      if (ridersOf(world, a) >= effect.most) return;
      setMark(world, b, HOST, a + 1);
      tell('take', kindOf(world, b), x, y);
      return;
    }
    case 'scare': {
      world.whole[AT.scared] = effect.ticks;
      tell('scare', YOU, x, y);
      return;
    }
    case 'flip': {
      world.whole[AT.down] = (whole(world, AT.down) + 2) % 4;
      tell('flip', YOU, x, y);
      return;
    }
    case 'stun': {
      const body = effect.to === 'a' ? a : b;
      if (body !== NOBODY) setMark(world, body, STUN, effect.ticks);
      tell(
        'stun',
        body === NOBODY ? tileAt(world, cell) : kindOf(world, body),
        x,
        y,
      );
      return;
    }
    default: {
      throw new TypeError(`Not an effect: ${String(effect satisfies never)}`);
    }
  }
}

/** Whether a rule would end the player as `to` of the meeting. */
const endsPlayer = ({ does }: Rule, { a, b }: Meeting): boolean =>
  does.some(
    (effect) => effect.do === 'end' && (effect.to === 'a' ? a : b) === PLAYER,
  );

/** Does what the design says comes of a meeting, if anything: whether it did. */
export function meet(
  game: Game,
  world: World,
  a: number,
  b: number,
  cell: number,
  tell: Tell,
): boolean {
  const meeting = { a, b, cell };
  const kind = kindOf(world, a);
  const rules = game.meets[kind * MOST_KINDS + other(world, meeting)];
  if (rules === null || rules === undefined) return false;
  const rule = rules.find((one) => meets(game, world, one, meeting));
  if (rule === undefined) return false;
  if (endsPlayer(rule, meeting)) {
    if (whole(world, AT.safe) > 0) return false;
    // While what hunts is scared, it is the one that ends.
    if (whole(world, AT.scared) > 0 && b !== NOBODY) {
      end(game, world, meeting, a === PLAYER ? 'b' : 'a', tell);
      apply(game, world, { do: 'score', points: 50 }, meeting, tell);
      return true;
    }
  }
  for (const effect of rule.does) apply(game, world, effect, meeting, tell);
  if (kindOf(world, a) === kind && b !== NOBODY) {
    setMark(world, a, HUSH, a === PLAYER ? 0 : HUSHED);
    setMark(world, b, HUSH, HUSHED);
  }
  return true;
}

/** Whether what `body` is leaves it out of a meeting now. */
const isHushed = (world: World, body: number): boolean =>
  mark(world, body, HUSH) > 0;

/** Has every two bodies that touch meet, and every body and the tile it is over. */
export function meetAll(game: Game, world: World, tell: Tell): void {
  const bodies = whole(world, AT.bodies);
  for (let a = 0; a < bodies; a += 1) {
    const kind = kindOf(world, a);
    if (kind < 0) continue;
    const half = game.bodies[kind]?.size ?? 0;
    for (let b = a + 1; b < bodies; b += 1) {
      const against = kindOf(world, b);
      if (against < 0) continue;
      const ab = game.meets[kind * MOST_KINDS + against] ?? null;
      const ba = game.meets[against * MOST_KINDS + kind] ?? null;
      if (ab === null && ba === null) continue;
      if (isHushed(world, a) || isHushed(world, b)) continue;
      const reach = half + (game.bodies[against]?.size ?? 0);
      if (apart(game, world, a, b) >= reach * reach) continue;
      if (ab === null) {
        meet(game, world, b, a, OFF, tell);
      } else {
        meet(game, world, a, b, OFF, tell);
      }
      if (kindOf(world, a) !== kind) break;
    }
    if (kindOf(world, a) !== kind) continue;
    const cell = cellAt(game, real(world, a, X), real(world, a, Y));
    if (cell !== OFF && tileAt(world, cell) !== NOTHING) {
      meet(game, world, a, NOBODY, cell, tell);
    }
  }
}
