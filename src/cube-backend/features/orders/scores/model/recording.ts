import { LANGUAGE_VERSION } from '@/arcade/shared/language-version';
import { isListed, ranked } from '@/arcade/shared/scores';

import {
  ARCADE_KEY,
  type Recorded,
  SCORE_PRICE,
} from '@/cube/shared/backend-protocol';

import type { Playing } from '@/cube-backend/entities/presence';

import { charged, type Floor, type Ready } from '../../floor';
import type { Followed } from './following';

/** Who asks for a score to be recorded, and what they play as they do; null for nothing. */
type Asking = { asker: string; atPlay: Playing<Followed> | null };

/**
 * Has scores recorded on `floor`. The page's word is not taken for one: it is
 * what the play has come to as the world ran it by the presses it was told of,
 * to its last life or to where its player got up.
 */
export function recordingOn(floor: Floor) {
  const { ledger, write } = floor;
  return async ({ asker, atPlay }: Asking): Promise<Ready> => {
    if (atPlay === null) return () => 'nothing-there';
    const { machine, coin, followed } = atPlay;
    const { seed, text } = coin;
    const game = { text, version: LANGUAGE_VERSION };
    const at = { machine, ...game };
    const isRecorded = (best: readonly Recorded[]): boolean =>
      best.some((row) => row.seed === seed);
    // One whose answer was lost on the way is asked for again, and paid for once.
    if (isRecorded(ledger.bestAt(at))) return () => null;
    /** Whether it is of a room: whoever watched it there has all its presses, and gets nothing by them at the arcade. */
    const isOfRoom = (): boolean =>
      machine === ARCADE_KEY && isRecorded(ledger.wonIn(game));
    if (isOfRoom()) return () => 'no-score';
    if (ledger.pocketOf(asker).balance < SCORE_PRICE) return () => 'short';
    const outcome = await followed.outcome();
    return ({ account }) => {
      if (outcome === null || outcome.score === 0) return 'no-score';
      const { score } = outcome;
      const before = ledger.bestAt(at);
      if (isRecorded(before)) return null;
      if (isOfRoom()) return 'no-score';
      if (!isListed(before, score)) return 'no-place';
      const denied = charged(floor, account, 'score');
      if (denied !== null) return denied;
      const best = ranked([...before, { player: account, score, seed }]);
      write({ about: 'scores', ...at, best });
      return null;
    };
  };
}
