import { createContext } from 'react';

import type { WithText } from '@/kernel/shared/typings';

import type { Row } from '@/arcade/shared/scores';

import type { Play } from '../../play';
import type { Offer } from './recording';

/** Whoever keeps the scores of machines for others to see, and for longer than a page is open. */
export type Keeper = {
  /** The scores kept in a sentence's game, the best first. */
  kept: (game: WithText) => readonly Row[];
  /** Whether whoever is here can have scores kept under a name of theirs; a best of their own is shown as theirs until they can. */
  isNamed: () => boolean;
  /** Hears of the play somebody is at, every frame until their turn is over. */
  hear: (play: Play) => void;
  /** What a machine asks about the score of a play that somebody is done with; null for nothing. */
  offer: (play: Play) => Offer | null;
};

/** Who keeps the scores of the machines on a page; null for nobody. */
export const KeeperContext = createContext<Keeper | null>(null);
