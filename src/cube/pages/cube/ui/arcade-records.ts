import { isListed, type Row } from '@/arcade/shared/scores';
import { LANGUAGE_VERSION } from '@/arcade/entities/game';
import {
  type Held,
  type Offer,
  type Play,
  type Recording,
  recordingOf,
} from '@/arcade/widgets/machine';

import {
  type Denial,
  LONGEST_PLAY,
  type Recorded,
  scoresAt,
} from '@/cube/shared/backend-protocol';
import { SCORE_PRICE } from '@/cube/entities/world';

import { shownId } from '../lib/public-id';
import type { WorldLink } from '../lib/world-link';
import type { WithTold } from './world';

/** The scores players have put on arcade machines. */
export type Records = {
  /** The table of machine `id` in the game it is `held` to have. */
  at: (id: string, held: Held) => readonly Row[];
  /** What the machine asks whoever has lost `play` at it; null for a score that has no place there. */
  recording: (id: string, held: Held, play: Play) => Recording | null;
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
  const recordedAt = (machine: string, { text }: Held): readonly Recorded[] => {
    const thing = scoresAt({ machine, text, version: LANGUAGE_VERSION });
    const entry = world.told().ledger.get(thing);
    return entry?.about === 'scores' ? entry.best : [];
  };
  const at: Records['at'] = (id, held) =>
    recordedAt(id, held).map(({ player, score }) => ({
      who: shownId(player),
      score,
    }));
  const offerAt = (id: string, held: Held, { seed }: Play): Offer => {
    if (!world.isSignedIn()) return { asks: SIGN_IN, record: null };
    // Where the world has yet to say what they have, it says so when it is asked.
    const { balance } = world.purse() ?? { balance: SCORE_PRICE };
    if (balance < SCORE_PRICE) return { asks: SHORT, record: null };
    return {
      asks: `KEEP IT FOR ${PRICE}?`,
      record: async () => {
        const denied = await world.ask({ do: 'record' });
        // After a lost connection it has yet to be told of the play again.
        if (denied === 'nothing-there') throw new Error('No play is known');
        if (denied !== null) return DENIED[denied] ?? UNKEPT;
        const own = recordedAt(id, held).findIndex((row) => row.seed === seed);
        return { scores: at(id, held), own };
      },
    };
  };

  return {
    at,
    recording: (id, held, play) => {
      const { score } = play.standing();
      const isKnown = play.isLost() && play.ticks() <= LONGEST_PLAY;
      if (!isKnown || !isListed(recordedAt(id, held), score)) return null;
      return recordingOf(held.picture, score, offerAt(id, held, play));
    },
  };
}
