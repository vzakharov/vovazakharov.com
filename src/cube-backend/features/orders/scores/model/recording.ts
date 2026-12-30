import { isListed, ranked } from '@/arcade/shared/scores';
import {
  LANGUAGE_VERSION,
  type Outcome,
  outcomeOf,
  type Replay,
  TICKS,
} from '@/arcade/entities/game';

import {
  ARCADE_KEY,
  LONGEST_PLAY,
  type Recorded,
  SCORE_PRICE,
} from '@/cube/shared/backend-protocol';
import type { AtEpoch } from '@/cube/shared/lib/clock';

import type { Playing } from '@/cube-backend/entities/presence';

import { charged, type Floor, type Ready } from '../../floor';

/** The world's time, in milliseconds since the epoch. */
export type WithClock = { clock: () => number };

/** Who asks for a score to be recorded, and what they play as they do; null for nothing. */
type Asking = { asker: string; atPlay: Playing | null };

/** Has whoever else waits for the world have it first. */
const turnOver = async (): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, 0);
  });

/** Has `play` over again, turning the world over to others every so often. */
async function judged(play: Replay): Promise<Outcome | null> {
  const going = outcomeOf(play);
  const goOn = async (): Promise<Outcome | null> => {
    const { done, value } = going.next();
    if (done === true) return value;
    await turnOver();
    return goOn();
  };
  return goOn();
}

/**
 * Has scores recorded on `floor`. The page's word is not taken for one: the
 * play is run over again from the presses the world was told of while it was on,
 * to its last life or to where its player got up, before anybody pays. An hour
 * of it may take seconds, so an account has as much judged as it has had the
 * time to play, and the longest play there is in advance.
 */
export function recordingOn(floor: Floor, { clock }: WithClock) {
  const { ledger, write } = floor;
  /** How many ticks each account has had judged ahead of the time to play them, and when that was. */
  const judgedAhead = new Map<string, AtEpoch & { ticks: number }>();

  /** Whether `account` may have `more` ticks judged; from here on they have. */
  const isDue = (account: string, more: number): boolean => {
    const epochMs = clock();
    const last = judgedAhead.get(account) ?? { ticks: 0, epochMs };
    const since = ((epochMs - last.epochMs) / 1000) * TICKS;
    const ticks = Math.max(0, last.ticks - since) + more;
    if (ticks > LONGEST_PLAY) return false;
    judgedAhead.set(account, { ticks, epochMs });
    return true;
  };

  return async ({ asker, atPlay }: Asking): Promise<Ready> => {
    if (atPlay === null) return () => 'nothing-there';
    const { machine, play } = atPlay;
    const { seed, text, presses, until: ticks } = play;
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
    const outcome = isDue(asker, ticks)
      ? await judged({ seed, text, presses, ticks })
      : null;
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
