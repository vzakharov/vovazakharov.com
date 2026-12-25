import { downOf, eastOf, headingOf } from '@/arcade/shared/headings';

import { type Deed, type KindId, NOTHING, YOU } from '../../design';
import {
  cellAt,
  cellBeside,
  columnOf,
  gapAcross,
  gapAlong,
  isOpen,
  isSolid,
  lay,
  OFF,
  rowOf,
} from './board';
import { apart, bring, nearest, NOBODY, paceOf } from './bodies';
import { dropAll } from './carrying';
import type { Game, Tell } from './game';
import { isPressed, stickOf } from './input';
import { turnSlope } from './slope';
import {
  AT,
  countOf,
  HEADING,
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

/** How many ticks a dash lasts, and how much faster it is. */
const DASH = 7;
const DASHES = 2.6;

/** How many ticks what is driven off or drawn in goes that way, whatever it wants. */
const SWAYED = 8;

/** Pushes every body of `kind`, or every one but the player's where none is given, to or from the player. */
function sway(
  game: Game,
  world: World,
  reach: number,
  sign: 1 | -1,
  kind: KindId | null,
): void {
  for (let body = 1; body < whole(world, AT.bodies); body += 1) {
    const is = kindOf(world, body);
    const shape = game.bodies[is];
    if (shape === null || shape === undefined || is === YOU) continue;
    if (kind !== null && is !== kind) continue;
    if (shape.role === 'ground' || shape.role === 'place') continue;
    if (apart(game, world, PLAYER, body) > reach * reach) continue;
    const dx = gapAcross(game, real(world, PLAYER, X), real(world, body, X));
    const dy = gapAlong(game, real(world, PLAYER, Y), real(world, body, Y));
    const heading = headingOf(dx * sign, dy * sign);
    setMark(world, body, HEADING, heading);
    if (shape.gait === 'cells') continue;
    if (shape.drive.do !== 'drift') setMark(world, body, STUN, -SWAYED);
    const speed = Math.max(0.16, paceOf(game, world, is) * 1.6);
    setReal(world, body, VX, eastOf(heading) * speed);
    setReal(world, body, VY, downOf(heading) * speed);
  }
}

function blink(game: Game, world: World, reach: number): void {
  const heading = mark(world, PLAYER, HEADING);
  for (let far = reach; far > 0; far -= 1) {
    const cell = cellAt(
      game,
      real(world, PLAYER, X) + eastOf(heading) * far,
      real(world, PLAYER, Y) + downOf(heading) * far,
    );
    if (cell === OFF || !isOpen(game, world, YOU, cell)) continue;
    setReal(world, PLAYER, X, columnOf(game, cell) + 0.5);
    setReal(world, PLAYER, Y, rowOf(game, cell) + 0.5);
    setReal(world, PLAYER, LEFT, 0);
    return;
  }
}

function swap(game: Game, world: World, kind: KindId): boolean {
  const with_ = nearest(game, world, PLAYER, kind);
  if (with_ === NOBODY) return false;
  for (const field of [X, Y, LEFT]) {
    const mine = real(world, PLAYER, field);
    setReal(world, PLAYER, field, real(world, with_, field));
    setReal(world, with_, field, mine);
  }
  setMark(world, with_, HUSH, 6);
  return true;
}

/** The cell the player faces. */
function cellAhead(game: Game, world: World): number {
  const heading = mark(world, PLAYER, HEADING);
  const here = cellAt(game, real(world, PLAYER, X), real(world, PLAYER, Y));
  if (here === OFF) return OFF;
  const [dx, dy] = [eastOf(heading), downOf(heading)];
  return cellBeside(game, here, Math.round(dx), Math.round(dy));
}

/** Turns the tile the player faces into nothing, or nothing into one. */
function build(game: Game, world: World, kind: KindId): boolean {
  const ahead = cellAhead(game, world);
  if (ahead === OFF) return false;
  const lies = tileAt(world, ahead);
  if (lies === kind) lay(game, world, ahead, NOTHING);
  else if (lies === NOTHING) lay(game, world, ahead, kind);
  else return false;
  return true;
}

/** Does `deed`; whether anything came of it. */
function done(game: Game, world: World, deed: Deed, tell: Tell): boolean {
  const heading = mark(world, PLAYER, HEADING);
  const x = real(world, PLAYER, X);
  const y = real(world, PLAYER, Y);
  switch (deed.do) {
    case 'shoot': {
      if (countOf(world, deed.kind) >= deed.most) return false;
      const out = 0.5;
      return (
        bring(
          game,
          world,
          deed.kind,
          x + eastOf(heading) * out,
          y + downOf(heading) * out,
          heading,
        ) !== NOBODY
      );
    }
    case 'lay': {
      if (countOf(world, deed.kind) >= deed.most) return false;
      const tile = game.tiles[deed.kind];
      const isFire = tile?.role === 'hazard';
      // Fire is laid at arm's length, and on whatever lies there.
      const cell = isFire ? cellAhead(game, world) : cellAt(game, x, y);
      if (cell === OFF) return false;
      if (tile !== null) {
        const lies = tileAt(world, cell);
        const isTaken = isFire ? isSolid(game, world, lies) : lies !== NOTHING;
        if (isTaken) return false;
        lay(game, world, cell, deed.kind);
        return true;
      }
      const laid = bring(
        game,
        world,
        deed.kind,
        columnOf(game, cell) + 0.5,
        rowOf(game, cell) + 0.5,
      );
      if (laid === NOBODY) return false;
      setMark(world, laid, HUSH, 25);
      return true;
    }
    case 'dash': {
      world.whole[AT.dash] = DASH;
      const pace = paceOf(game, world, YOU) * DASHES;
      setReal(world, PLAYER, VX, eastOf(heading) * pace);
      setReal(world, PLAYER, VY, downOf(heading) * pace);
      return true;
    }
    case 'blink': {
      blink(game, world, deed.reach);
      return true;
    }
    case 'blast': {
      sway(game, world, deed.reach, 1, null);
      return true;
    }
    case 'call': {
      sway(game, world, deed.reach, -1, deed.kind);
      return true;
    }
    case 'flip': {
      turnSlope(game, world, 2);
      return true;
    }
    case 'swap': {
      return swap(game, world, deed.kind);
    }
    case 'hue': {
      setMark(world, PLAYER, HUE, 1 - mark(world, PLAYER, HUE));
      return true;
    }
    case 'build': {
      return build(game, world, deed.kind);
    }
    case 'drop': {
      dropAll(world, tell);
      return true;
    }
    case 'hush': {
      return true;
    }
    default: {
      throw new TypeError(`Not a deed: ${String(deed satisfies never)}`);
    }
  }
}

/** Whether the player holds every other body where it is, this tick. */
export const isHushing = (game: Game, world: World): boolean =>
  game.design.deed?.do === 'hush' &&
  isPressed(world) &&
  kindOf(world, PLAYER) === YOU &&
  (world.fraction[METER] ?? 0) > 0;

/** Has the button do what it does, where it is down, ready, and can be paid for. */
export function act(game: Game, world: World, tell: Tell): void {
  const { deed } = game.design;
  if (deed === null || !isPressed(world)) return;
  if (kindOf(world, PLAYER) !== YOU) return;
  const tick = whole(world, AT.tick);
  if (tick < whole(world, AT.ready)) return;
  const meter = world.fraction[METER] ?? 0;
  if (deed.cost > 0 && meter < deed.cost) return;
  if (!done(game, world, deed, tell)) return;
  if (deed.cost > 0) world.fraction[METER] = meter - deed.cost;
  world.whole[AT.ready] = tick + deed.every;
  tell('deed', YOU, real(world, PLAYER, X), real(world, PLAYER, Y));
}

/** Whether the player is doing anything, which is when time goes where it is theirs. */
export function isStirring(world: World): boolean {
  const [sx, sy] = stickOf(world);
  return sx !== 0 || sy !== 0 || isPressed(world);
}
