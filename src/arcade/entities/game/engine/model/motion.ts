import { downOf, eastOf, HEADINGS, lengthOf } from '@/arcade/shared/headings';

import { type KindId, NOTHING, TICKS, YOU } from '../../design';
import {
  cellAt,
  cellBeside,
  isOpen,
  isSolid,
  lay,
  OFF,
  settled,
} from './board';
import { paceOf } from './bodies';
import type { Game, Tell } from './game';
import { lowerOf } from './slope';
import {
  AT,
  GROUNDED,
  HEADING,
  kindOf,
  LEFT,
  mark,
  MX,
  MY,
  PLAYER,
  real,
  setMark,
  setReal,
  tileAt,
  TRACE,
  TRACE_STEPS,
  VX,
  VY,
  whole,
  type World,
  X,
  Y,
} from './world';

const QUARTER = HEADINGS / 4;

/** How hard things fall, in cells a second a second. */
export const PULL = 38;

/** How hard they are drawn to the middle: little enough for a ship to climb out. */
const DRAW = 4;

/** Hears of `body` having run into the solid tile of `cell`. */
export type Bump = (body: number, cell: number) => void;

/** The way things fall at `body`, as a unit vector; nowhere where nothing pulls. */
export function pullAt(
  { design, wide, tall }: Game,
  world: World,
  body: number,
): readonly [number, number] {
  const { pull } = design.laws;
  if (pull === 'none') return [0, 0];
  if (pull === 'down') {
    const way = QUARTER + whole(world, AT.down) * QUARTER;
    return [Math.round(eastOf(way)), Math.round(downOf(way))];
  }
  const dx = wide / 2 - real(world, body, X);
  const dy = tall / 2 - real(world, body, Y);
  const far = lengthOf(dx, dy);
  return far < 0.5 ? [0, 0] : [dx / far, dy / far];
}

/** Puts `body` at `(x, y)` once the edges have had their say: false where that ends it. */
function put(
  game: Game,
  world: World,
  body: number,
  x: number,
  y: number,
): boolean {
  const at = settled(game, x, y);
  if (at === null) return false;
  setReal(world, body, X, at[0]);
  setReal(world, body, Y, at[1]);
  return true;
}

/**
 * Pushes the tile of `cell` a cell on along `(dx, dy)`, where it is one that
 * is pushed and the way is free.
 */
function shove(
  game: Game,
  world: World,
  cell: number,
  dx: number,
  dy: number,
  tell: Tell,
): boolean {
  const tile = tileAt(world, cell);
  if (game.tiles[tile]?.shoved !== true) return false;
  const next = cellBeside(game, cell, dx, dy);
  if (next === OFF) return false;
  const { hangs } = game.tiles[tile] ?? {};
  // What takes its time to fall is too heavy to be lifted.
  if (hangs !== undefined && lowerOf(game, world, next) === cell) return false;
  const lies = tileAt(world, next);
  // What is not solid is covered by what is pushed onto it.
  if (lies !== NOTHING && isSolid(game, world, lies)) return false;
  lay(game, world, cell, NOTHING);
  lay(game, world, next, tile);
  tell('shove', tile, next % game.wide, Math.floor(next / game.wide));
  return true;
}

/** Whether a body of `kind` going `(dx, dy)` can go into `cell`, having pushed what gives. */
function givesWay(
  game: Game,
  world: World,
  kind: KindId,
  cell: number,
  dx: number,
  dy: number,
  tell: Tell,
): boolean {
  if (isOpen(game, world, kind, cell)) return true;
  return kind === YOU && cell !== OFF && shove(game, world, cell, dx, dy, tell);
}

/** Sets `body`, standing in the middle of a cell, off to the next along `heading`: whether it could. */
export function setOff(
  game: Game,
  world: World,
  body: number,
  heading: number,
  tell: Tell,
  bump: Bump,
): boolean {
  const dx = Math.round(eastOf(heading));
  const dy = Math.round(downOf(heading));
  const here = cellAt(game, real(world, body, X), real(world, body, Y));
  const next = here === OFF ? OFF : cellBeside(game, here, dx, dy);
  setMark(world, body, HEADING, heading);
  if (!givesWay(game, world, kindOf(world, body), next, dx, dy, tell)) {
    if (next !== OFF) bump(body, next);
    return false;
  }
  setReal(world, body, LEFT, 1);
  return true;
}

/** Moves `body` on its way to the next cell, and into its middle at the end. */
function goOnInCells(
  game: Game,
  world: World,
  body: number,
  pace: number,
): boolean {
  const left = real(world, body, LEFT);
  if (left <= 0) {
    setReal(world, body, MX, 0);
    setReal(world, body, MY, 0);
    return true;
  }
  const step = Math.min(left, pace);
  const heading = mark(world, body, HEADING);
  const mx = Math.round(eastOf(heading)) * step;
  const my = Math.round(downOf(heading)) * step;
  setReal(world, body, MX, mx);
  setReal(world, body, MY, my);
  const rest = left - step;
  const x = real(world, body, X) + mx;
  const y = real(world, body, Y) + my;
  const there = rest < 1e-9;
  setReal(world, body, LEFT, there ? 0 : rest);
  return put(
    game,
    world,
    body,
    there ? Math.floor(x) + 0.5 : x,
    there ? Math.floor(y) + 0.5 : y,
  );
}

/** The first cell of those the `points` of a body's leading edge are in that is shut to it. */
function shutAt(
  game: Game,
  world: World,
  kind: KindId,
  points: ReadonlyArray<readonly [number, number]>,
): number | null {
  for (const [px, py] of points) {
    const cell = cellAt(game, px, py);
    if (!isOpen(game, world, kind, cell)) return cell;
  }
  return null;
}

/** Moves a free `body` by its velocity, an axis at a time, stopped or turned back by what is solid. */
function goOnFree(game: Game, world: World, body: number, bump: Bump): boolean {
  const kind = kindOf(world, body);
  const shape = game.bodies[kind];
  if (shape === null || shape === undefined) return true;
  const half = shape.size * 0.86;
  // One wider than a cell is held up only by what is in its own row or column.
  const flank = Math.min(half * 0.7, 0.45);
  const rebounds = shape.drive.do === 'drift' && kind !== YOU;
  const [px, py] = pullAt(game, world, body);
  const x = real(world, body, X);
  const y = real(world, body, Y);
  let vx = real(world, body, VX);
  let vy = real(world, body, VY);
  let mx = vx;
  let my = vy;
  setMark(world, body, GROUNDED, 0);
  const edgeX = x + vx + Math.sign(vx) * half;
  const onX =
    vx === 0
      ? null
      : shutAt(game, world, kind, [
          [edgeX, y - flank],
          [edgeX, y + flank],
        ]);
  if (onX === OFF && shape.brittle) return false;
  if (onX !== null) {
    if (px * vx > 0) setMark(world, body, GROUNDED, 1);
    vx = rebounds ? -vx : 0;
    mx = 0;
    if (onX !== OFF) bump(body, onX);
  }
  const edgeY = y + vy + Math.sign(vy) * half;
  const onY =
    vy === 0
      ? null
      : shutAt(game, world, kind, [
          [x + mx - flank, edgeY],
          [x + mx + flank, edgeY],
        ]);
  if (onY === OFF && shape.brittle) return false;
  if (onY !== null) {
    if (py * vy > 0) setMark(world, body, GROUNDED, 1);
    vy = rebounds ? -vy : 0;
    my = 0;
    if (onY !== OFF) bump(body, onY);
  }
  if (kindOf(world, body) !== kind) return true;
  setReal(world, body, VX, vx);
  setReal(world, body, VY, vy);
  setReal(world, body, MX, mx);
  setReal(world, body, MY, my);
  return put(game, world, body, x + mx, y + my);
}

/** What a tick's worth of the pull adds to the speed of what feels `weight` of it. */
export const gainOf = ({ design }: Game, weight = 1): number =>
  ((design.laws.pull === 'centre' ? DRAW : PULL) * weight) / TICKS / TICKS;

/** Draws a heavy free body down by a tick's worth of the pull. */
function fall(game: Game, world: World, body: number, weight?: number): void {
  const [px, py] = pullAt(game, world, body);
  const gained = gainOf(game, weight);
  // Never so fast that a cell goes by unseen.
  const most = 0.7;
  const clamped = (v: number) => Math.max(-most, Math.min(most, v));
  setReal(world, body, VX, clamped(real(world, body, VX) + px * gained));
  setReal(world, body, VY, clamped(real(world, body, VY) + py * gained));
}

/** Moves `body` on by a tick: false where that took it off the board for good. */
export function goOn(
  game: Game,
  world: World,
  body: number,
  bump: Bump,
): boolean {
  const kind = kindOf(world, body);
  const shape = game.bodies[kind];
  if (shape === null || shape === undefined) return true;
  if (shape.gait === 'cells') {
    return goOnInCells(game, world, body, paceOf(game, world, kind));
  }
  if (shape.heavy) fall(game, world, body, shape.weight);
  return goOnFree(game, world, body, bump);
}

/** Notes where the player is, for whatever follows them. */
export function keepTrace(world: World): void {
  const at = (whole(world, AT.tick) % TRACE) * 2;
  world.trace[at] = Math.round(real(world, PLAYER, X) * TRACE_STEPS);
  world.trace[at + 1] = Math.round(real(world, PLAYER, Y) * TRACE_STEPS);
}

/** Where the player was `ago` ticks before now, `ago` less than `TRACE`. */
export function tracedAt(world: World, ago: number): readonly [number, number] {
  const at = ((whole(world, AT.tick) - ago + TRACE * 4) % TRACE) * 2;
  return [
    (world.trace[at] ?? 0) / TRACE_STEPS,
    (world.trace[at + 1] ?? 0) / TRACE_STEPS,
  ];
}
