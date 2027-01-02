import { pick } from '@/kernel/shared/lib/collections';
import type { WithNumber } from '@/kernel/shared/typings';

import { memo } from '@/dice/shared/lib/memo';

import type { WithNamed } from '../../chart';
import {
  type Arms,
  arms,
  type Dice,
  diceOf,
  type Doorways,
  doorways,
  type FixedDice,
  fixedDiceOf,
  lenses,
  mazeNumber,
  owners,
  type Regions,
  regions,
  type Sown,
} from '../../floor';
import {
  metro,
  METRO_FLOOR,
  type WithServices,
  type WithWatched,
} from '../../metro';
import { type Names, names } from './room-names';
import { type Told, toldFirst } from './told-walls';

/**
 * A world's floors as they are laid: regions, the arms they meet on, the
 * doorways cut into their walls, the rooms the metro takes, and what rooms are
 * called, each answered for one place at a time from that place alone, whatever
 * the floor's width. No other maze has its number, so what is kept of a maze is
 * kept under that.
 */
export type RolledMaze = Dice &
  FixedDice &
  Regions &
  Arms &
  Doorways &
  Told &
  Names &
  WithNamed &
  WithWatched &
  WithServices &
  WithNumber & {
    /** `cutKind` as if the maze had every floor to itself: the walls that regions, arms and doorways tell of. */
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
  const taken = metro({ bent, lens, regions: land, cut });
  const told = toldFirst(taken);
  return {
    number,
    ...dice,
    ...fixed,
    ...land,
    ...crosses,
    ...cut,
    ...told,
    ...pick(
      taken,
      'stationsNamed',
      'watchedAt',
      'linesBy',
      'layingLine',
      'sideOf',
    ),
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
