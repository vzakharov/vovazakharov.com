import { headingOf } from '@/arcade/shared/headings';

import { type KindId, NOTHING, TICKS, YOU } from '../../design';
import { isLost, isWon } from './aims';
import { closeIn } from './arena';
import { comeIn } from './begin';
import {
  cellAt,
  columnOf,
  gapAcross,
  gapAlong,
  lay,
  OFF,
  rowOf,
} from './board';
import { bring, nearest, NOBODY, remove } from './bodies';
import { carry } from './carrying';
import { act, isHushing, isStirring } from './deeds';
import { driveOn, isHeldBy, marshal } from './drives';
import { die } from './effects';
import type { Game, Tell } from './game';
import { closeTrail, LOOK, stir } from './matter';
import { meet, meetAll } from './meeting';
import { goOn, keepTrace, tracedAt } from './motion';
import { renew } from './places';
import { clearRows } from './rows';
import { turnSlope } from './slope';
import { steerPlayer } from './steering';
import {
  AT,
  FUSE,
  HOST,
  HUSH,
  kindOf,
  mark,
  METER,
  MX,
  MY,
  PLAYER,
  real,
  setMark,
  setReal,
  STATUS,
  STUN,
  tileAt,
  TRACE,
  whole,
  type World,
  X,
  Y,
} from './world';

/** Leaves the trail behind the player, and closes it where they have come round. */
function leaveTrail(game: Game, world: World, from: number, tell: Tell): void {
  const { trail, fills } = game.design.laws;
  if (trail === NOTHING || kindOf(world, PLAYER) !== YOU) return;
  const to = cellAt(game, real(world, PLAYER, X), real(world, PLAYER, Y));
  if (to === from || to === OFF || from === OFF) return;
  if (tileAt(world, from) === NOTHING) {
    lay(game, world, from, trail);
    world.whole[AT.opened] = whole(world, AT.opened) + 1;
  }
  if (fills === NOTHING || tileAt(world, to) !== fills) return;
  if (whole(world, AT.opened) === 0) return;
  world.whole[AT.opened] = 0;
  closeTrail(game, world, tell);
}

/** Ends the player where their head is over their own tail. */
function biteTail(game: Game, world: World, tell: Tell): void {
  const tail = whole(world, AT.tail);
  if (tail === 0 || kindOf(world, PLAYER) !== YOU) return;
  const speed = game.bodies[YOU]?.speed ?? 1;
  const [x, y] = [real(world, PLAYER, X), real(world, PLAYER, Y)];
  for (let cell = 2; cell <= tail; cell += 1) {
    const ago = Math.round((cell * TICKS) / speed);
    if (ago >= TRACE || ago > whole(world, AT.tick)) return;
    const [tx, ty] = tracedAt(world, ago);
    const dx = gapAcross(game, x, tx);
    const dy = gapAlong(game, y, ty);
    if (dx * dx + dy * dy < 0.2) {
      die(game, world, tell);
      return;
    }
  }
}

/** Has every body and tile kind that sends something out send it, when it is time. */
function emit(game: Game, world: World, tell: Tell): void {
  const now = whole(world, AT.tick);
  const send = (kind: KindId, x: number, y: number, body: number): void => {
    const emits = game.design.kinds[kind]?.emits;
    if (emits === undefined) return;
    if (whole(world, AT.counts + emits.kind) >= 14) return;
    const target =
      emits.aimed && body >= 0 ? nearest(game, world, body, YOU) : NOBODY;
    const heading =
      target === NOBODY
        ? undefined
        : headingOf(
            gapAcross(game, x, real(world, target, X)),
            gapAlong(game, y, real(world, target, Y)),
          );
    const sent = bring(game, world, emits.kind, x, y, heading);
    if (sent === NOBODY) return;
    tell('bring', emits.kind, x, y);
  };
  for (const kind of game.emitting) {
    const every = game.design.kinds[kind]?.emits?.every ?? 1;
    if (game.bodies[kind] === null) {
      if (now % every !== 0) continue;
      const start = now / every;
      for (let n = 0; n < game.cells; n += 1) {
        const cell = (n * 7 + start * 31) % game.cells;
        if (tileAt(world, cell) !== kind) continue;
        send(kind, columnOf(game, cell) + 0.5, rowOf(game, cell) + 0.5, -1);
        break;
      }
      continue;
    }
    const bodies = whole(world, AT.bodies);
    for (let body = 1; body < bodies; body += 1) {
      if (kindOf(world, body) !== kind) continue;
      if ((now + body * 17) % every !== 0) continue;
      send(kind, real(world, body, X), real(world, body, Y), body);
    }
  }
}

/** Counts down what runs out by itself, and brings the player back in. */
function runDown(game: Game, world: World, tell: Tell): void {
  for (const slot of [AT.scared, AT.safe]) {
    world.whole[slot] = Math.max(0, whole(world, slot) - 1);
  }
  const { meter, laws } = game.design;
  if (meter !== null) {
    const left = world.fraction[METER] ?? 0;
    const after = Math.min(meter.full, left - meter.drains / TICKS);
    world.fraction[METER] = Math.max(0, after);
  }
  const now = whole(world, AT.tick);
  if (laws.turns > 0 && now % laws.turns === 0) {
    turnSlope(game, world, 1);
    tell('flip', YOU, game.wide / 2, game.tall / 2);
  }
  if (laws.closing > 0 && now % laws.closing === 0) closeIn(game, world);
  const away = whole(world, AT.away);
  if (away > 0) {
    world.whole[AT.away] = away - 1;
    if (away === 1) {
      comeIn(game, world, tell);
      world.whole[AT.safe] = TICKS * 1.5;
      world.whole[AT.opened] = 0;
      if (laws.fills !== NOTHING) clear(game, world, laws.trail);
    }
  }
}

/** Takes every tile of `kind` off the board. */
function clear(game: Game, world: World, kind: KindId): void {
  for (let cell = 0; cell < game.cells; cell += 1) {
    if (tileAt(world, cell) === kind) lay(game, world, cell, NOTHING);
  }
}

/** Moves every body but the player's on by a tick. */
function moveOthers(
  game: Game,
  world: World,
  tell: Tell,
  bump: (body: number, cell: number) => void,
): void {
  const isHushed = isHushing(game, world);
  if (isHushed) {
    const cost = game.design.deed?.cost ?? 0;
    world.fraction[METER] = Math.max(0, (world.fraction[METER] ?? 0) - cost);
  }
  for (let body = 1; body < whole(world, AT.bodies); body += 1) {
    const kind = kindOf(world, body);
    const shape = game.bodies[kind];
    if (shape === null || shape === undefined || kind === YOU) continue;
    const hush = mark(world, body, HUSH);
    if (hush > 0) setMark(world, body, HUSH, hush - 1);
    if (mark(world, body, HOST) > 0) continue;
    const stun = mark(world, body, STUN);
    if (stun !== 0) setMark(world, body, STUN, stun - Math.sign(stun));
    const held =
      (isHushed && shape.role !== 'shot') ||
      stun > 0 ||
      isHeldBy(game, world, body, shape.drive);
    if (held) {
      setReal(world, body, MX, 0);
      setReal(world, body, MY, 0);
      continue;
    }
    if (shape.fuse > 0) {
      const fuse = mark(world, body, FUSE) - 1;
      setMark(world, body, FUSE, fuse);
      if (fuse <= 0) {
        remove(game, world, body);
        continue;
      }
    }
    if (stun === 0) driveOn(game, world, body, tell, bump);
    if (!goOn(game, world, body, bump)) remove(game, world, body);
  }
}

/**
 * Runs `world` on by one tick with `input`, `PAD`'s bits, held on the panel,
 * and tells `tell` what comes of it. Does nothing once the round is over.
 */
export function tick(
  game: Game,
  world: World,
  input: number,
  tell: Tell,
): void {
  if (whole(world, AT.status) !== STATUS.playing) return;
  const { laws, control } = game.design;
  world.whole[AT.input] = input;
  const last = whole(world, AT.tick);
  if (laws.time === 'yours' && !isStirring(world) && last % 8 !== 0) {
    // A moment that nobody uses goes by an eighth as fast.
    world.whole[AT.tick] = last + 1;
    for (let body = 0; body < whole(world, AT.bodies); body += 1) {
      setReal(world, body, MX, 0);
      setReal(world, body, MY, 0);
    }
    return;
  }
  world.whole[AT.tick] = last + 1;
  /** A body against a wall meets the wall, unless it is one that is pushed or falls. */
  const bump = (body: number, cell: number): void => {
    const tile = game.tiles[tileAt(world, cell)];
    if (tile === null || tile === undefined) return;
    const { shoved, falls } = tile;
    if (!shoved && !falls) meet(game, world, body, NOBODY, cell, tell);
    if (game.bodies[kindOf(world, body)]?.brittle === true) {
      remove(game, world, body);
    }
  };
  const [x, y] = [real(world, PLAYER, X), real(world, PLAYER, Y)];
  const from = cellAt(game, x, y);
  steerPlayer(game, world, control, tell, bump);
  act(game, world, tell);
  if (kindOf(world, PLAYER) === YOU) {
    // A piece has gone on already, a row or a column at a time.
    if (control !== 'drop' && !goOn(game, world, PLAYER, bump)) {
      world.whole[AT.safe] = 0;
      die(game, world, tell);
    }
    keepTrace(world);
    const here = cellAt(game, real(world, PLAYER, X), real(world, PLAYER, Y));
    if (here !== OFF && game.tiles[tileAt(world, here)]?.dug === true) {
      tell(
        'dig',
        tileAt(world, here),
        real(world, PLAYER, X),
        real(world, PLAYER, Y),
      );
      meet(game, world, PLAYER, NOBODY, here, tell);
      if (game.tiles[tileAt(world, here)]?.dug === true) {
        lay(game, world, here, NOTHING);
      }
    }
    leaveTrail(game, world, from, tell);
  }
  const moved =
    Math.abs(real(world, PLAYER, MX)) + Math.abs(real(world, PLAYER, MY)) >
    1e-6;
  world.whole[AT.moved] = Number(moved);
  marshal(game, world);
  moveOthers(game, world, tell, bump);
  carry(game, world);
  meetAll(game, world, tell);
  biteTail(game, world, tell);
  stir(game, world, tell);
  if (whole(world, AT.tick) % LOOK === 0) clearRows(game, world, tell);
  renew(game, world);
  emit(game, world, tell);
  runDown(game, world, tell);
  if (whole(world, AT.lives) <= 0 || isLost(game, world)) {
    world.whole[AT.status] = STATUS.lost;
  } else if (isWon(game, world)) {
    world.whole[AT.status] = STATUS.won;
  }
}
