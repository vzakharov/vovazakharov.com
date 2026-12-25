import { type Aim, type KindId, NOTHING, YOU } from '../../design';
import { cellAt, isOpen } from './board';
import type { Game } from './game';
import { flood } from './matter';
import {
  AT,
  countOf,
  kindOf,
  METER,
  real,
  tileAt,
  whole,
  type World,
  X,
  Y,
} from './world';

/** Ticks between two looks at the aims that take a look at the whole board. */
const EVERY = 10;

/** Calls `see` with where each body of `kind` is; how many there are. */
function each(
  world: World,
  kind: KindId,
  see: (x: number, y: number) => void,
): number {
  let count = 0;
  for (let body = 0; body < whole(world, AT.bodies); body += 1) {
    if (kindOf(world, body) !== kind) continue;
    count += 1;
    see(real(world, body, X), real(world, body, Y));
  }
  return count;
}

/** The share of `kind`'s bodies that `isIn` holds of, 0 where there are none. */
function shareOf(
  world: World,
  kind: KindId,
  isIn: (x: number, y: number) => boolean,
): number {
  let inside = 0;
  const count = each(world, kind, (x, y) => {
    if (isIn(x, y)) inside += 1;
  });
  return count === 0 ? 0 : inside / count;
}

function together(world: World, kind: KindId, within: number): number {
  let [sx, sy] = [0, 0];
  const count = each(world, kind, (x, y) => {
    sx += x;
    sy += y;
  });
  if (count === 0) return 0;
  const [mx, my] = [sx / count, sy / count];
  return shareOf(
    world,
    kind,
    (x, y) => (x - mx) * (x - mx) + (y - my) * (y - my) <= within * within,
  );
}

/** The share of `from`'s tiles that a way over `by` leads from to one of `to`. */
function joined(
  game: Game,
  world: World,
  { from, to, by }: Extract<Aim, { want: 'joined' }>,
): number {
  const seen = new Uint8Array(game.cells);
  const isWay = (cell: number): boolean => {
    const tile = tileAt(world, cell);
    return tile === by || tile === to || tile === from;
  };
  for (let cell = 0; cell < game.cells; cell += 1) {
    if (tileAt(world, cell) === to) flood(game, cell, seen, isWay);
  }
  let [reached, count] = [0, 0];
  for (let cell = 0; cell < game.cells; cell += 1) {
    if (tileAt(world, cell) !== from) continue;
    count += 1;
    reached += seen[cell] ?? 0;
  }
  return count === 0 ? 0 : reached / count;
}

function penned(
  game: Game,
  world: World,
  { of, cells }: Extract<Aim, { want: 'penned' }>,
): number {
  let shut = 0;
  const count = each(world, of, (x, y) => {
    const seen = new Uint8Array(game.cells);
    const room = flood(
      game,
      cellAt(game, x, y),
      seen,
      (cell) => isOpen(game, world, of, cell),
      cells + 1,
    );
    if (room <= cells) shut += 1;
  });
  return count === 0 ? 0 : shut / count;
}

/** How many of `kind` a round begins with. */
export const startOf = (game: Game, world: World, kind: KindId): number => {
  const stock = game.design.kinds[kind]?.stock;
  const rounds = whole(world, AT.round) - 1;
  return Math.max(1, (stock?.count ?? 1) + (stock?.more ?? 0) * rounds);
};

/** How near the aim is, from 0 to 1; the round is won at 1. */
export function progressOf(game: Game, world: World): number {
  const { aim } = game.design;
  switch (aim.want) {
    case 'none': {
      const start = Math.max(1, whole(world, AT.free));
      return 1 - Math.min(1, countOf(world, aim.of) / start);
    }
    case 'many': {
      return Math.min(1, countOf(world, aim.of) / aim.count);
    }
    case 'tally': {
      return Math.min(1, whole(world, AT.tally) / aim.count);
    }
    case 'last':
    case 'band': {
      return Math.min(1, whole(world, AT.held) / aim.ticks);
    }
    case 'cover': {
      const free = Math.max(1, whole(world, AT.free));
      // A solid one is laid round the edges to begin with, and that was not won.
      const given = game.solid[aim.of] === 1 ? game.cells - free : 0;
      const won = Math.max(0, countOf(world, aim.of) - given);
      return Math.min(1, won / free / aim.share);
    }
    case 'apart': {
      const middle = game.wide / 2;
      const left = shareOf(world, aim.left, (x) => x < middle);
      const right = shareOf(world, aim.right, (x) => x >= middle);
      return (left + right) / 2;
    }
    case 'together': {
      return together(world, aim.of, aim.within);
    }
    case 'joined': {
      return joined(game, world, aim);
    }
    case 'penned': {
      return penned(game, world, aim);
    }
    case 'order': {
      return Math.min(1, whole(world, AT.next) / aim.count);
    }
    default: {
      throw new TypeError(`Not an aim: ${String(aim satisfies never)}`);
    }
  }
}

/** What `AT.free` is at the start of a round: what the aim's share is a share of. */
export function measureOf(game: Game, world: World): number {
  const { aim } = game.design;
  if (aim.want === 'none') return countOf(world, aim.of);
  let free = 0;
  for (let cell = 0; cell < game.cells; cell += 1) {
    const tile = tileAt(world, cell);
    if (tile === NOTHING || !(game.solid[tile] === 1)) free += 1;
  }
  return free;
}

const LOOKED = new Set(['apart', 'together', 'joined', 'penned', 'cover']);

/** Whether the round is won, having counted this tick towards an aim that takes time. */
export function isWon(game: Game, world: World): boolean {
  const { aim } = game.design;
  const tick = whole(world, AT.tick);
  if (aim.want === 'last') world.whole[AT.held] = whole(world, AT.held) + 1;
  if (aim.want === 'band') {
    const count = countOf(world, aim.of);
    if (count >= aim.least && count <= aim.most) {
      world.whole[AT.held] = whole(world, AT.held) + 1;
    }
  }
  if (LOOKED.has(aim.want) && tick % EVERY !== 0) return false;
  // A board that begins at its aim is not yet won: nobody has done a thing.
  return tick > EVERY && progressOf(game, world) >= 1;
}

/** Whether something other than the player's own end has lost the round. */
export function isLost(game: Game, world: World): boolean {
  return game.design.losses.some((loss) => {
    switch (loss.when) {
      case 'fewer': {
        return countOf(world, loss.of) < loss.than;
      }
      case 'more': {
        return countOf(world, loss.of) > loss.than;
      }
      case 'empty': {
        return (world.fraction[METER] ?? 0) <= 0;
      }
      case 'late': {
        return whole(world, AT.tick) > loss.ticks;
      }
      default: {
        throw new TypeError(`Not a loss: ${String(loss satisfies never)}`);
      }
    }
  });
}

/** Whether the design has a body for the player at all. */
export const hasPlayer = ({ design }: Game): boolean =>
  design.control !== 'tilt' && design.kinds[YOU]?.form === 'body';
