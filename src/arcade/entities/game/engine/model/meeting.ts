import { downOf, eastOf } from '@/arcade/shared/headings';

import { NOTHING, type Rule } from '../../design';
import { cellAt, gapAcross, gapAlong, OFF } from './board';
import { apart, NOBODY } from './bodies';
import { apply, end, HUSHED, type Meeting, other, spot } from './effects';
import type { Game, Tell } from './game';
import { pullAt } from './motion';
import {
  AT,
  HEADING,
  HUE,
  HUSH,
  kindOf,
  mark,
  MOST_KINDS,
  MX,
  MY,
  PLAYER,
  real,
  setMark,
  tileAt,
  whole,
  type World,
  X,
  Y,
} from './world';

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
