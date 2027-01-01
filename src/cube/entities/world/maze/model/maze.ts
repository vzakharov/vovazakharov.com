import type { WithNumber } from '@/kernel/shared/typings';

import { memo } from '@/dice/shared/lib/memo';

import { type Doorways, doorways } from './doorways';
import { type Arms, arms } from './maze-arms';
import {
  type Dice,
  diceOf,
  type FixedDice,
  fixedDiceOf,
  mazeNumber,
  type Sown,
} from './maze-dice';
import { lenses } from './maze-lens';
import { owners } from './maze-owners';
import { type Regions, regions } from './maze-regions';
import { metro } from './metro';
import { METRO_FLOOR } from './metro-rooms';
import { type Names, names } from './room-names';
import { type Told, toldFirst } from './told-walls';

/**
 * A world's floors as they are laid: regions, the arms they meet on, the
 * doorways cut into their walls, and what their rooms are called, each answered
 * for one place at a time from that place alone, whatever the floor's width. No
 * other maze has its number, so what is kept of a maze is kept under that.
 */
export type RolledMaze = Dice &
  FixedDice &
  Regions &
  Arms &
  Doorways &
  Told &
  Names &
  WithNumber & {
    /** `cutKind` as if nothing but the maze were on any floor: what corridors, arms and doorways tell of is there by this alone. */
    mazeKind: Doorways['cutKind'];
  };

/** A maze laid by `dice`, with `fixed` for what no pick of a maze changes. */
export function laidBy(
  dice: Dice,
  fixed: FixedDice,
  number: string,
): RolledMaze {
  const lens = lenses(dice.push);
  const owned = owners(lens);
  const land = regions(dice.bent, owned);
  const crosses = arms(dice.bent, land);
  const cut = doorways(dice.bent, land, crosses);
  const { bent } = dice;
  const told = toldFirst(metro({ bent, lens, regions: land, cut }));
  return {
    number,
    ...dice,
    ...fixed,
    ...land,
    ...crosses,
    ...cut,
    ...told,
    mazeKind: (n, wall) => (n === METRO_FLOOR ? cut : told).cutKind(n, wall),
    ...names(owned),
  };
}

/** The maze of floors of `world`, with nothing of it laid. */
export const mazeAfresh = (world: Sown): RolledMaze =>
  laidBy(diceOf(world), fixedDiceOf(world), mazeNumber(world));

/** Enough for the planted world and what a test lays beside it. */
const KEPT_MAZES = 8;
const mazes = memo<RolledMaze>(KEPT_MAZES);

/** The maze of floors of `world`, the same one for all who ask, since it keeps what it has laid. */
export const maze = (world: Sown): RolledMaze =>
  mazes(`${world.seed}/${world.maze}`, () => mazeAfresh(world));
