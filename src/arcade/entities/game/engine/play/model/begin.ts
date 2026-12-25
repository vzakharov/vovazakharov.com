import type { Ticked } from '@/kernel/shared/typings';

import type { WithScore } from '@/arcade/shared/scores';

import { TICKS, type WithLives, YOU } from '../../../design';
import {
  bringIn,
  cellFor,
  enterPiece,
  hasPlayer,
  keepTrace,
  measureOf,
  standOnRoad,
  strew,
} from '../../law';
import {
  AT,
  blankWorld,
  bring,
  columnOf,
  firstTurn,
  type Game,
  METER,
  OFF,
  PLAYER,
  rowOf,
  send,
  type Tell,
  TELL_NOBODY,
  TRACE,
  type World,
} from '../../world';
import { layOut } from './arena';

/**
 * Where the player comes in: the bottom for one bound to it, the middle of an
 * edge or of the board, the top for one that falls.
 */
export function comeIn(
  game: Game,
  world: World,
  tell: Tell = TELL_NOBODY,
): void {
  const { control, laws } = game.design;
  const { wide, tall } = game;
  if (!hasPlayer(game)) return;
  if (control === 'drop') {
    enterPiece(game, world, tell);
    return;
  }
  if (control === 'rail' || control === 'rim') {
    bring(game, world, YOU, wide / 2, tall - 0.5, 24);
    return;
  }
  // What the place began as is what they come into, and stand on.
  world.whole[AT.down] = firstTurn(laws.pull);
  const cell = cellFor(game, world, YOU, 0);
  if (cell === OFF) return;
  const heading = standOnRoad(game, world, YOU, 0)?.headed ?? 0;
  bring(
    game,
    world,
    YOU,
    columnOf(game, cell) + 0.5,
    rowOf(game, cell) + 0.5,
    heading,
  );
  // A car stands until it is given gas.
  if (control === 'car') send(world, PLAYER, heading, 0);
}

/** What a round takes over from the one before it. */
export type Carried = WithLives & WithScore;

/** What a round has come to, and how long it has taken. */
export type Tallied = Carried & Ticked;

/** Seeds between two games behind doors of one act: another lie of the same land behind each. */
const NEXT_DOOR = 101;

/** Seeds between two rounds. */
const NEXT_ROUND = 7919;

/**
 * The world as round `round` of `game` begins. How it lies is the game's own,
 * the same for whoever plays it, and another behind each of the `doors` gone
 * through; what luck there is in it from then on is thrown from `seed`.
 */
export function begin(
  game: Game,
  seed: number,
  round = 1,
  carried: Carried | null = null,
  doors = 0,
): World {
  const world = blankWorld();
  const { kinds, laws, meter, lives, seed: own } = game.design;
  const apart = doors * NEXT_DOOR + round * NEXT_ROUND;
  Object.assign(world.whole, {
    [AT.seed]: own + apart,
    [AT.score]: carried?.score ?? 0,
    [AT.lives]: carried?.lives ?? lives,
    [AT.round]: round,
    [AT.down]: firstTurn(laws.pull),
    [AT.march]: 1,
    [AT.safe]: TICKS,
    [AT.tail]: laws.tailLength,
    [AT.wide]: game.wide,
    [AT.tall]: game.tall,
    [AT.bodies]: 1,
  });
  world.fraction[METER] = meter?.full ?? 0;
  layOut(game, world);
  // Whoever comes in may have to stand on it.
  for (const [kind, { stock }] of kinds.entries()) {
    if (stock.place === 'core') strew(game, world, kind, 'core');
  }
  comeIn(game, world);
  for (const [kind, { stock }] of kinds.entries()) {
    if (kind === YOU) continue;
    const { place, count, more } = stock;
    if (count === 0 || place === 'core') continue;
    const isSide = place === 'ours' || place === 'theirs';
    if (
      place === 'everywhere' ||
      place === 'lattice' ||
      place === 'floor' ||
      (isSide && game.tiles[kind] !== null)
    ) {
      strew(game, world, kind, place);
      continue;
    }
    for (let nth = 0; nth < count + more * (round - 1); nth += 1) {
      bringIn(game, world, kind, nth);
    }
  }
  world.whole[AT.free] = measureOf(game, world);
  for (let ago = 0; ago < TRACE; ago += 1) {
    world.whole[AT.tick] = ago;
    keepTrace(world);
  }
  Object.assign(world.whole, {
    [AT.tick]: 0,
    [AT.seed]: seed + apart,
    [AT.draws]: 0,
  });
  return world;
}
