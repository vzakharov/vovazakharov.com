import { pick } from '@/kernel/shared/lib/collections';
import type { WithText } from '@/kernel/shared/typings';

import { isListed, type Row } from '@/arcade/shared/scores';
import { LANGUAGE_VERSION } from '@/arcade/entities/game';

import {
  type Denial,
  initialsOf,
  LONGEST_PLAY,
  type Recorded,
  roomOfMachine,
  SCORE_PRICE,
  scoresAt,
} from '@/cube/shared/backend-protocol';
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

/** The floor machine `id` is on; null for one at the arcade. */
function floorOf(id: string): number | null {
  const room = roomOfMachine(id);
  return room === null ? null : Number(room.slice(0, room.indexOf('/')));
}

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
      who: initialsOf(player),
      score,
    }));
  /**
   * What machine `id` asks whoever is done with `play` at it, and puts its
   * score on the table by; null for a score that has no place there.
   */
  const offer = (id: string, play: Playing) => {
    const { score } = play.standing();
    const isJudged = play.ticks() <= LONGEST_PLAY;
    if (!isJudged || !isListed(recordedAt(id, play), score)) return null;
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

  /** The best score of `player` on every table they are on, those they stand highest on first. */
  const heldBy = (player: string) =>
    [...world.told().ledger.values()]
      .flatMap((entry) => {
        if (entry.about !== 'scores') return [];
        const { machine, text, version, best } = entry;
        const nth = best.findIndex((one) => one.player === player);
        const row = best[nth];
        if (row === undefined) return [];
        return {
          table: scoresAt(entry),
          text,
          ...pick(row, 'score'),
          outdoneBy: nth,
          floor: floorOf(machine),
          isOfOld: version.major !== LANGUAGE_VERSION.major,
        };
      })
      .toSorted(
        (one, other) =>
          one.outdoneBy - other.outdoneBy || other.score - one.score,
      );

  return { at, offer, heldBy };
}
