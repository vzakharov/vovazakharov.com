import { createContext } from 'react';

import type { WithText } from '@/kernel/shared/typings';

import type { Row, WithScore } from '@/arcade/shared/scores';

import type { Play } from '../../play';
import type { Offer } from './recording';

/** The best score that whoever is here has on one table. */
export type OwnScore = WithText &
  WithScore & {
    /** Tells its table from any other. */
    table: string;
    /** How many scores there are better. */
    outdoneBy: number;
    /** The floor of the cube its machine is on; null for the arcade. */
    floor: number | null;
    /** Whether its sentence may say another game by now than it was made in. */
    isOfOld: boolean;
  };

/** Whoever keeps the scores of machines for others to see, and for longer than a page is open. */
export type Keeper = {
  /** The scores kept in a sentence's game, the best first. */
  kept: (game: WithText) => readonly Row[];
  /** Whether scores can be kept under the name of whoever is here; until they can, a table shows them a best of their own. */
  isNamed: () => boolean;
  /** The tables that whoever is here is on, those they stand highest on first; the same array until `follow` says otherwise. */
  own: () => readonly OwnScore[];
  /** Calls `told` when there may be other scores; answers with the way to stop. */
  follow: (told: () => void) => () => void;
  /** Hears of the play somebody is at, every frame until their turn is over. */
  hear: (play: Play) => void;
  /** What a machine asks about the score of a play that somebody is done with; null for nothing. */
  offer: (play: Play) => Offer | null;
};

/** Who keeps the scores of the machines on a page; null for nobody. */
export const KeeperContext = createContext<Keeper | null>(null);
