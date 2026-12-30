import {
  type Outcome,
  pressesFed,
  type Rerun,
  rerunOf,
} from '@/arcade/entities/game';

import type { Coin } from '@/cube/shared/backend-protocol';

import type { Following } from '@/cube-backend/entities/presence';

/** How many ticks are run at one go, of all the plays together: some twenty milliseconds of them. */
const AT_ONCE = 2000;

/** How many of those go to one play before the next has its turn. */
const TURN = 500;

/** Milliseconds between two goes, in which whoever else waits for the world has it. */
const EVERY = 50;

/** The most presses of one play that wait to be run: a play told over again, after a lost connection, has all of its waiting. */
const MOST_WAITING = 1 << 18;

/** A play the world runs as its presses come. */
export type Followed = Following & {
  /**
   * What the play has come to, once all that was told of it by now has been
   * run; null for one that is no play, or that is no longer followed.
   */
  outcome: () => Promise<Outcome | null>;
};

/** A play as those who run it by turns see it. */
type Running = {
  /** Runs it on by no more than `atMost` ticks, and answers how many it took the time of. */
  run: (atMost: number) => number;
  isBehind: () => boolean;
};

/**
 * What follows every play begun with a coin. However many there are, and
 * however long their players say they are, they are run by turns within a set
 * share of the world's time, so a play that is far behind holds up no other.
 */
export function followingOf(): (coin: Coin) => Followed {
  /** The plays with ticks yet to be run, whose turn it is first. */
  const behind = new Set<Running>();
  let isGoing = false;

  const goOn = (): void => {
    if (isGoing || behind.size === 0) return;
    isGoing = true;
    setTimeout(() => {
      isGoing = false;
      let left = AT_ONCE;
      for (const play of behind) {
        behind.delete(play);
        left -= play.run(Math.min(TURN, left));
        // Those put back are come to again, after all the others.
        if (play.isBehind()) behind.add(play);
        if (left <= 0) break;
      }
      goOn();
    }, EVERY);
  };

  return (coin) => {
    const { feed, hands, unread } = pressesFed();
    /** Null for a play that is no longer followed, or never was one. */
    let rerun: Rerun | null = null;
    let isBegun = false;
    let isFollowed = true;
    let known = 0;
    let failure: { error: unknown } | null = null;
    const waiting: Array<() => void> = [];

    const isBehind = (): boolean =>
      isFollowed &&
      (!isBegun ||
        (rerun !== null && rerun.ticks() < known && !rerun.outcome().isLost));
    const settle = (): void => {
      for (const resolve of waiting.splice(0)) resolve();
    };
    const drop = (): void => {
      isFollowed = false;
      rerun = null;
      settle();
    };
    const run = (atMost: number): number => {
      if (!isBehind()) return 0;
      const from = rerun?.ticks() ?? 0;
      // Reading a sentence takes its time as well, and is a turn of its own.
      const isRead = isBegun;
      try {
        if (!isRead) rerun = rerunOf(coin, hands);
        isBegun = true;
        rerun?.runTo(Math.min(known, from + atMost));
      } catch (error) {
        // Whoever asks what came of the play hears of it.
        failure = { error };
        drop();
      }
      if (!isBehind()) settle();
      return isRead ? (rerun?.ticks() ?? from) - from : TURN;
    };
    const play: Running = { run, isBehind };
    const isOver = (): boolean =>
      !isFollowed || (isBegun && (rerun?.outcome().isLost ?? true));

    return {
      press: ({ presses, until }) => {
        if (isOver()) return;
        if (unread() + presses.length > MOST_WAITING) {
          drop();
          return;
        }
        feed(presses);
        known = until;
        behind.add(play);
        goOn();
      },
      outcome: async () => {
        if (isBehind()) {
          behind.add(play);
          goOn();
          await new Promise<void>((resolve) => {
            waiting.push(resolve);
          });
        }
        if (failure !== null) throw failure.error;
        return rerun?.outcome() ?? null;
      },
      drop,
    };
  };
}
