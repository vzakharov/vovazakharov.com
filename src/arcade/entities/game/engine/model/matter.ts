import {
  FOUR_WAYS,
  isToPoint,
  type KindId,
  NOTHING,
  type Tile,
} from '../../design';
import { cellAt, cellBeside, columnOf, lay, OFF, rowOf } from './board';
import { bring, NOBODY, pick } from './bodies';
import type { Game, Tell } from './game';
import { happens } from './places';
import { heightOf, lowerOf } from './slope';
import {
  AT,
  kindOf,
  PLAYER,
  real,
  tileAt,
  whole,
  type World,
  X,
  Y,
} from './world';

/** How many ticks lie between two looks at the board, and so what an age counts in. */
export const LOOK = 6;

/** The tile of `cell` a cell down, where that is free; a body it comes down on meets it there. */
function drop(
  game: Game,
  world: World,
  cell: number,
  tile: KindId,
  hangs = 0,
): void {
  const next = lowerOf(game, world, cell);
  if (next === OFF || tileAt(world, next) !== NOTHING) {
    world.ages[cell] = 0;
    return;
  }
  // Its age is how long it has had nothing below it, on the way down too.
  const hung = Math.min(255, (world.ages[cell] ?? 0) + 1);
  world.ages[cell] = hung;
  if (hung * LOOK < hangs) return;
  lay(game, world, cell, NOTHING);
  lay(game, world, next, tile);
  world.ages[next] = hung;
}

function age(
  game: Game,
  world: World,
  cell: number,
  kind: KindId,
  { spreads, fades }: Tile,
  tell: Tell,
): void {
  const lain = Math.min(255, (world.ages[cell] ?? 0) + 1);
  world.ages[cell] = lain;
  const x = columnOf(game, cell) + 0.5;
  const y = rowOf(game, cell) + 0.5;
  if (spreads !== undefined && lain % Math.ceil(spreads.every / LOOK) === 0) {
    const [dx, dy] = FOUR_WAYS[pick(world, 4)] ?? FOUR_WAYS[0];
    const next = cellBeside(game, cell, dx, dy);
    const isOver = next !== OFF && tileAt(world, next) === spreads.over;
    if (isOver && happens(world, spreads.chance)) {
      lay(game, world, next, kind);
      tell('turn', kind, x + dx, y + dy);
    }
  }
  if (fades === undefined || lain < fades.after / LOOK) return;
  tell('turn', fades.into, x, y);
  if (game.bodies[fades.into] !== null && fades.into !== NOTHING) {
    lay(game, world, cell, NOTHING);
    bring(game, world, fades.into, x, y);
  } else lay(game, world, cell, fades.into);
}

/** Lets tiles that lie side by side do what the design says comes of it. */
function react(game: Game, world: World, tell: Tell): void {
  for (const { a, b, into, chance } of game.reactions) {
    if (whole(world, AT.counts + a) === 0) continue;
    if (whole(world, AT.counts + b) === 0) continue;
    for (let cell = 0; cell < game.cells; cell += 1) {
      if (tileAt(world, cell) !== a) continue;
      for (const [dx, dy] of FOUR_WAYS) {
        const next = cellBeside(game, cell, dx, dy);
        if (next === OFF || tileAt(world, next) !== b) continue;
        if (!happens(world, chance)) continue;
        lay(game, world, cell, into[0]);
        lay(game, world, next, into[1]);
        tell('turn', into[0], columnOf(game, cell), rowOf(game, cell));
        break;
      }
    }
  }
}

/** The cells that something falling lies in, the lowest first. */
function looseIn(game: Game, world: World): readonly number[] {
  const { cells, restless, tiles } = game;
  if (restless.every((kind) => tiles[kind]?.falls !== true)) return [];
  const found: Array<readonly [cell: number, height: number]> = [];
  for (let cell = 0; cell < cells; cell += 1) {
    const kind = tileAt(world, cell);
    if (kind === NOTHING || tiles[kind]?.falls !== true) continue;
    found.push([cell, heightOf(game, world, cell)]);
  }
  return found.toSorted(([, one], [, other]) => one - other).map(([at]) => at);
}

/** Has every tile that does something by itself do it, once every `LOOK` ticks; the lowest falls first, so that none falls twice in one look. */
export function stir(game: Game, world: World, tell: Tell): void {
  if (whole(world, AT.tick) % LOOK !== 0) return;
  const { cells, restless, reactions, design, tiles } = game;
  const isFlat = !isToPoint(design.laws.pull);
  if (!isFlat) {
    for (const cell of looseIn(game, world)) {
      const kind = tileAt(world, cell);
      drop(game, world, cell, kind, tiles[kind]?.hangs);
    }
  }
  if (restless.length > 0) {
    const up = whole(world, AT.down) % 4 < 2;
    for (let n = 0; n < cells; n += 1) {
      const cell = up ? cells - 1 - n : n;
      const kind = tileAt(world, cell);
      const tile = kind === NOTHING ? null : tiles[kind];
      if (tile === null || tile === undefined) continue;
      if (tile.falls) {
        if (isFlat) drop(game, world, cell, kind, tile.hangs);
      } else if (tile.spreads !== undefined || tile.fades !== undefined) {
        age(game, world, cell, kind, tile, tell);
      }
    }
  }
  if (reactions.length > 0) react(game, world, tell);
}

/** Every cell reached from `from` over cells `isOver` allows, marked in `seen`; how many are new. */
export function flood(
  game: Game,
  from: number,
  seen: Uint8Array,
  isOver: (cell: number) => boolean,
  most: number = Number.POSITIVE_INFINITY,
): number {
  if (from === OFF || seen[from] === 1 || !isOver(from)) return 0;
  const queue = [from];
  seen[from] = 1;
  let count = 1;
  for (let head = 0; head < queue.length && count < most; head += 1) {
    const cell = queue[head] ?? OFF;
    for (const [dx, dy] of FOUR_WAYS) {
      const next = cellBeside(game, cell, dx, dy);
      if (next === OFF || seen[next] === 1 || !isOver(next)) continue;
      seen[next] = 1;
      count += 1;
      queue.push(next);
    }
  }
  return count;
}

/** Fills the ground the player's trail has closed off: every part of it with no other body in it. */
export function closeTrail(game: Game, world: World, tell: Tell): void {
  const { trail, fills } = game.design.laws;
  const seen = new Uint8Array(game.cells);
  const isFree = (cell: number) => tileAt(world, cell) === NOTHING;
  for (let body = PLAYER + 1; body < whole(world, AT.bodies); body += 1) {
    if (kindOf(world, body) === NOBODY) continue;
    const at = cellAt(game, real(world, body, X), real(world, body, Y));
    flood(game, at, seen, isFree);
  }
  let taken = 0;
  for (let cell = 0; cell < game.cells; cell += 1) {
    const isShut = isFree(cell) && seen[cell] !== 1;
    if (!isShut && tileAt(world, cell) !== trail) continue;
    lay(game, world, cell, fills);
    taken += 1;
  }
  world.whole[AT.score] =
    whole(world, AT.score) + taken * 5 * whole(world, AT.round);
  tell('close', fills, real(world, PLAYER, X), real(world, PLAYER, Y));
}
