/** Where each of a pack makes for on its way to what they are all after. */
import { downOf, eastOf, lengthOf } from '@/arcade/shared/headings';

import type { Pack, Side } from '../../../design';
import {
  apart,
  AT,
  cellAt,
  cellOf,
  type Game,
  HEADING,
  HOST,
  isShut,
  kindOf,
  mark,
  NOBODY,
  OFF,
  placeOf,
  tileAt,
  towards,
  whole,
  type World,
} from '../../world';

/** Every other of `body`'s kind that gets about by itself. */
export function* fellowsOf(world: World, body: number): Generator<number> {
  const kind = kindOf(world, body);
  for (let other = 1; other < whole(world, AT.bodies); other += 1) {
    if (other === body || kindOf(world, other) !== kind) continue;
    if (mark(world, other, HOST) === 0) yield other;
  }
}

/** Whether a pack is not taking its sides now, but going straight for what it is after. */
const isRushing = ({ waves }: Pack, world: World): boolean =>
  waves !== null &&
  whole(world, AT.tick) % (waves.gather + waves.rush) >= waves.gather;

/** How many of `body`'s kind come before it, and the first of them; `NOBODY` where that is itself. */
function rankOf(world: World, body: number): { nth: number; first: number } {
  let [nth, first] = [0, NOBODY];
  for (const other of fellowsOf(world, body)) {
    if (other > body) break;
    if (nth === 0) first = other;
    nth += 1;
  }
  return { nth, first };
}

/** The free cell nearest a corner of the board, the one `nth` round; `OFF` where there is none along the slope from it. */
function cornerOf(game: Game, world: World, nth: number): number {
  const { wide, tall } = game;
  const isEast = nth % 4 === 1 || nth % 4 === 2;
  const isLow = nth % 4 >= 2;
  for (let far = 1.5; far < Math.min(wide, tall) / 2; far += 1) {
    const cell = cellAt(
      game,
      isEast ? wide - far : far,
      isLow ? tall - far : far,
    );
    if (cell !== OFF && !isShut(game, tileAt(world, cell))) return cell;
  }
  return OFF;
}

/** Which way from `whom` the side of `body` is, the first of its pack being `first`. */
function wayFrom(
  game: Game,
  world: World,
  body: number,
  whom: number,
  side: Exclude<Side, 'at' | 'corner'>,
  first: number,
): readonly [number, number] {
  const facing = mark(world, whom, HEADING);
  const [ex, ey] = [eastOf(facing), downOf(facing)];
  switch (side) {
    case 'ahead': {
      return [ex, ey];
    }
    case 'behind': {
      return [-ex, -ey];
    }
    case 'flank': {
      const [dx, dy] = towards(game, world, whom, body);
      const turn = dy * ex - dx * ey < 0 ? -1 : 1;
      return [-ey * turn, ex * turn];
    }
    case 'across': {
      if (first === NOBODY) return [ex, ey];
      const [dx, dy] = towards(game, world, first, whom);
      const far = lengthOf(dx, dy);
      return far === 0 ? [-ex, -ey] : [dx / far, dy / far];
    }
    default: {
      throw new TypeError(`Not a side: ${String(side satisfies never)}`);
    }
  }
}

/**
 * The cell `body` makes for on its way to `whom`: as far to its side of them as
 * nothing is in between, since one behind a wall can be a long walk off; or
 * their own, for one that goes straight.
 */
export function postOf(
  game: Game,
  world: World,
  body: number,
  whom: number,
): number {
  const own = cellOf(game, world, whom);
  const pack = game.bodies[kindOf(world, body)]?.pack;
  if (pack === undefined || isRushing(pack, world)) return own;
  if (apart(game, world, body, whom) < pack.pounce * pack.pounce) return own;
  const { nth, first } = rankOf(world, body);
  const side = pack.sides[nth % pack.sides.length] ?? 'at';
  if (side === 'at') return own;
  if (side === 'corner') {
    const corner = cornerOf(game, world, nth);
    return corner === OFF ? own : corner;
  }
  const [dx, dy] = wayFrom(game, world, body, whom, side, first);
  const [x, y] = placeOf(world, whom);
  let post = own;
  for (let far = 1; far <= pack.standoff; far += 1) {
    const cell = cellAt(game, x + dx * far, y + dy * far);
    if (cell === OFF || isShut(game, tileAt(world, cell))) break;
    post = cell;
  }
  return post;
}
