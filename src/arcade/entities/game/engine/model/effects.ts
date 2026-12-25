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
  TICKS,
  type Which,
  YOU,
} from '../../design';
import { cellAt, gapAcross, gapAlong, isOpen, lay, OFF, rowOf } from './board';
import { bring, NOBODY, paceOf, pick, remove, removeAll } from './bodies';
import { ridersOf } from './carrying';
import type { Game, Tell } from './game';
import { bringIn } from './places';
import { struckFrom } from './rally';
import { turnSlope } from './slope';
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
export const HUSHED = 10;

/** How many ticks what is flung goes where it was flung. */
const REELS = 9;

/** How many ticks nothing harms whoever comes out of a game within the game. */
const DAZZLED = TICKS * 1.5;

/** One meeting: `a` a body, and `b` a body, or, that being `NOBODY`, the tile in `cell`. */
export type Meeting = { a: number; b: number; cell: number };

/** The kind of what `b` is, as the meeting finds it. */
export const other = (world: World, { b, cell }: Meeting): KindId =>
  b === NOBODY ? tileAt(world, cell) : kindOf(world, b);

export const spot = (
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
  removeAll(game, world, YOU);
  world.whole[AT.lives] = whole(world, AT.lives) - 1;
  world.whole[AT.away] = TICKS;
  world.whole[AT.peg] = 0;
}

/** Ends what is `to` of the meeting. */
export function end(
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
  if (kindOf(world, body) === YOU) {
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
  const { drive, heavy } = game.bodies[kindOf(world, body)] ?? {};
  if (drive?.do !== 'drift' && heavy !== true)
    setMark(world, body, STUN, -REELS);
  setMark(world, body, HEADING, heading);
  setReal(world, body, VX, eastOf(heading) * speed);
  setReal(world, body, VY, downOf(heading) * speed);
}

const speedOf = (world: World, body: number): number => {
  const vx = real(world, body, VX);
  const vy = real(world, body, VY);
  return lengthOf(vx, vy);
};

/** Some cell a body of `kind` can be in, or, those tried all being shut, any. */
function openCell(game: Game, world: World, kind: KindId): number {
  let cell = pick(world, game.cells);
  for (let t = 0; t < 40 && !isOpen(game, world, kind, cell); t += 1) {
    cell = pick(world, game.cells);
  }
  return cell;
}

export function apply(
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
      if (game.design.control === 'tilt') {
        world.whole[AT.lives] = whole(world, AT.lives) - 1;
        tell('die', YOU, x, y);
        return;
      }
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
      const [struck, by] = effect.to === 'a' ? [a, b] : [b, a];
      if (struck !== NOBODY) {
        const [fx, fy] =
          by === NOBODY
            ? spot(game, world, meeting, effect.to === 'a' ? 'b' : 'a')
            : struckFrom(game, world, by, struck);
        // What the pull slows and quickens would else go off as it happened to come.
        const kind = kindOf(world, struck);
        const speed =
          game.bodies[kind]?.weight === undefined
            ? speedOf(world, struck)
            : paceOf(game, world, kind);
        fling(game, world, struck, fx, fy, speed);
      }
      tell('bounce', kindOf(world, a), x, y);
      return;
    }
    case 'warp': {
      const body = effect.to === 'a' ? a : b;
      if (body === NOBODY) return;
      const to = openCell(game, world, kindOf(world, body));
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
      turnSlope(game, world, 2);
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
    case 'enter': {
      // Coming out again, they have not seen what goes on out here for a while.
      world.whole[AT.safe] = Math.max(whole(world, AT.safe), DAZZLED);
      tell('enter', YOU, x, y);
      return;
    }
    default: {
      throw new TypeError(`Not an effect: ${String(effect satisfies never)}`);
    }
  }
}
