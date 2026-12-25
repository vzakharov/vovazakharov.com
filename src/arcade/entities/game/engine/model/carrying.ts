import { TICKS, YOU } from '../../design';
import { gapAcross, gapAlong } from './board';
import { letGo } from './bodies';
import type { Game, Tell } from './game';
import { tracedAt } from './motion';
import {
  AT,
  HOST,
  HUSH,
  kindOf,
  LEFT,
  mark,
  MX,
  MY,
  PLAYER,
  real,
  setMark,
  setReal,
  whole,
  type World,
  X,
  Y,
} from './world';

/** How many ride along with `host`. */
export function ridersOf(world: World, host: number): number {
  let count = 0;
  for (let body = 1; body < whole(world, AT.bodies); body += 1) {
    if (kindOf(world, body) >= 0 && mark(world, body, HOST) === host + 1) {
      count += 1;
    }
  }
  return count;
}

/** Puts what rides along where its host was, one behind another. */
export function carry(game: Game, world: World): void {
  let behind = 0;
  for (let body = 1; body < whole(world, AT.bodies); body += 1) {
    const host = mark(world, body, HOST) - 1;
    if (host < 0 || kindOf(world, body) < 0) continue;
    let to: readonly [number, number];
    if (host === PLAYER) {
      behind += 1;
      to = tracedAt(world, Math.min(200, behind * 5));
    } else {
      to = [real(world, host, X), real(world, host, Y) - 0.4];
    }
    setReal(world, body, MX, gapAcross(game, real(world, body, X), to[0]));
    setReal(world, body, MY, gapAlong(game, real(world, body, Y), to[1]));
    setReal(world, body, X, to[0]);
    setReal(world, body, Y, to[1]);
    setReal(world, body, LEFT, 0);
  }
}

/** Drops what the player has with them, in the cells they are left in. */
export function dropAll(world: World, tell: Tell): void {
  for (let body = 1; body < whole(world, AT.bodies); body += 1) {
    if (mark(world, body, HOST) !== PLAYER + 1) continue;
    setReal(world, body, X, Math.floor(real(world, body, X)) + 0.5);
    setReal(world, body, Y, Math.floor(real(world, body, Y)) + 0.5);
    setMark(world, body, HUSH, TICKS);
  }
  if (letGo(world, PLAYER) > 0) {
    tell('drop', YOU, real(world, PLAYER, X), real(world, PLAYER, Y));
  }
}
