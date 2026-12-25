import type { WithText } from '@/kernel/shared/typings';

import { isListed, type Row } from '@/arcade/shared/scores';
import { LANGUAGE_VERSION } from '@/arcade/entities/game';

import {
  type Denial,
  LONGEST_PLAY,
  type Recorded,
  scoresAt,
} from '@/cube/shared/backend-protocol';
import { shownId } from '@/cube/entities/player';
import { SCORE_PRICE } from '@/cube/entities/world';
import type { WithTold, WorldLink } from '@/cube/features/link';

import type { Playing } from './playing';

const PRICE = `${String(SCORE_PRICE)} CUBLES`;

/** What the glass says to whoever has less than that. */
const SHORT = `IT TAKES ${PRICE} TO KEEP IT`;
const SIGN_IN = 'SIGN IN TO KEEP A SCORE';
/** What it says to whoever has a death waiting for them. */
const DEAD = 'YOU ARE DEAD IN THE CUBE';

/** What the glass says of a denial, any other but as the last of these. */
const DENIED: Partial<Record<Denial, string>> = {
  short: SHORT,
  'signed-out': SIGN_IN,
  dead: DEAD,
  'no-place': 'BETTER SCORES CAME FIRST',
};
const UNKEPT = 'THIS ONE CANNOT BE KEPT';

/** The scores players have put on arcade machines, read off what `world` has told, and the way to have it put others there. */
export function recordsOf(world: WorldLink & WithTold) {
  const recordedAt = (
    machine: string,
    { text }: WithText,
  ): readonly Recorded[] => {
    const thing = scoresAt({ machine, text, version: LANGUAGE_VERSION });
    const entry = world.told().ledger.get(thing);
    return entry?.about === 'scores' ? entry.best : [];
  };
  /** The table of machine `id` in the game of a sentence. */
  const at = (id: string, game: WithText): readonly Row[] =>
    recordedAt(id, game).map(({ player, score }) => ({
      who: shownId(player),
      score,
    }));
  /**
   * What machine `id` asks whoever has lost `play` at it, and puts its score on
   * the table by; null for a score that has no place there.
   */
  const offer = (id: string, play: Playing) => {
    const { score } = play.standing();
    const isKnown = play.isLost() && play.ticks() <= LONGEST_PLAY;
    if (!isKnown || !isListed(recordedAt(id, play), score)) return null;
    if (!world.isSignedIn()) return { asks: SIGN_IN, record: null };
    if (world.death() !== null) return { asks: DEAD, record: null };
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
        const own = recordedAt(id, play).findIndex(
          ({ seed }) => seed === play.seed,
        );
        return { scores: at(id, play), own };
      },
    };
  };

  return { at, offer };
}
