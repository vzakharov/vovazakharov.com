import type { Timed, Titled } from '@/kernel/shared/typings';

import type { Point as Spot } from '@/scene/shared/lib/plane';

import type { Row } from '@/arcade/shared/scores';
import type { Game, Happening, WithKind, World } from '@/arcade/entities/game';

/** How many pages come before a card's own, and how many there are with them. */
export type Among = { before: number; altogether: number };

/** Something that has just happened at a place in cells, for as long as it is worth a flash. */
export type Mark = Spot &
  WithKind & {
    what: Happening;
    /** How many seconds ago. */
    ago: number;
  };

/** A question under a title, and which of its answers is `chosen`. */
export type Asking = Titled & {
  /** The first of them is what it is about. */
  says: readonly string[];
  /** None where there is nothing to answer. */
  choices: readonly string[];
  chosen: number;
};

/** The table of the best, the row at `own` standing out: whoever looks has just come by it. */
export type Listing = { scores: readonly Row[]; own?: number };

/**
 * What a machine's glass is showing, whole: the same scene painted by the same
 * picture is the same glass, so whatever blinks, rolls or shimmers in one goes
 * by `seconds`, its clock.
 */
export type Scene = Timed &
  (
    | {
        show: 'game';
        game: Game;
        world: World;
        /** How far on the glass is from the last tick to the next, from 0 to 1. */
        since: number;
        /** What happened in the last second, the latest last. */
        marks: readonly Mark[];
        /** A line over the board, as between rounds; null for none. */
        over: string | null;
        /** How many seconds whoever has just come in is reminded of what is to be done; null once they are not. */
        reminded?: number | null;
      }
    /** The name, the maker and the year, and a line that blinks. */
    | { show: 'title'; prompt: string }
    /** How it is played, and a line at its foot, its pages `among` those of other cards. */
    | { show: 'card'; foot: string; among?: Among }
    | (Listing & { show: 'scores' })
    | (Asking & { show: 'asks' })
  );
