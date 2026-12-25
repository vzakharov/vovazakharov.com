import type { Row } from '@/arcade/shared/scores';
import { LANGUAGE_VERSION } from '@/arcade/entities/game';
import {
  type Held,
  isListed,
  type Offer,
  type Play,
  scoresOf,
  type Signing,
  signingOf,
} from '@/arcade/widgets/machine';

import {
  type Denial,
  LONGEST_PLAY,
  scoresAt,
} from '@/cube/shared/backend-protocol';
import { SCORE_PRICE } from '@/cube/entities/world';

import type { WorldLink } from '../lib/world-link';
import type { WithTold } from './world';

/** The scores players have put on arcade machines. */
export type Records = {
  /** Those on machine `id` in the game it is `held` to have. */
  at: (id: string, held: Held) => readonly Row[];
  /** What the machine asks whoever has lost `play` at it; null for a score that has no place there. */
  signing: (id: string, held: Held, play: Play) => Signing | null;
};

const PRICE = `${String(SCORE_PRICE)} CUBLES`;

/** What the glass says to whoever has less than that. */
const SHORT = `IT TAKES ${PRICE} TO KEEP IT`;
const SIGN_IN = 'SIGN IN TO KEEP A SCORE';

/** What the glass says of a denial, any other but as the last of these. */
const DENIED: Partial<Record<Denial, string>> = {
  short: SHORT,
  'signed-out': SIGN_IN,
  'no-place': 'BETTER SCORES CAME FIRST',
};
const UNKEPT = 'THIS ONE CANNOT BE KEPT';

/** Reads the scores off what `world` has told, and has it put others there. */
export function recordsOf(world: WorldLink & WithTold): Records {
  /** The letters the last score was signed with. */
  let signed = 'AAA';

  const at: Records['at'] = (machine, { text }) => {
    const thing = scoresAt({ machine, text, version: LANGUAGE_VERSION });
    const entry = world.told().ledger.get(thing);
    return entry?.about === 'scores' ? entry.best : [];
  };
  const offerAt = (id: string, held: Held): Offer => {
    const untold = { letters: signed, record: null };
    if (!world.isSignedIn()) return { ...untold, asks: SIGN_IN };
    // Where the world has yet to say what they have, it says so when it is asked.
    const { balance } = world.purse() ?? { balance: SCORE_PRICE };
    if (balance < SCORE_PRICE) return { ...untold, asks: SHORT };
    return {
      asks: `KEEP IT FOR ${PRICE}?`,
      letters: signed,
      record: async (who) => {
        signed = who;
        const denied = await world.ask({ do: 'record', who });
        // After a lost connection it has yet to be told of the play again.
        if (denied === 'nothing-there') throw new Error('No play is known');
        return denied === null
          ? scoresOf(held, at(id, held), null)
          : (DENIED[denied] ?? UNKEPT);
      },
    };
  };

  return {
    at,
    signing: (id, held, play) => {
      const { score } = play.standing();
      const isKnown = play.isLost() && play.ticks() <= LONGEST_PLAY;
      if (!isKnown || !isListed(held, at(id, held), score)) return null;
      return signingOf(held.picture, score, offerAt(id, held));
    },
  };
}
