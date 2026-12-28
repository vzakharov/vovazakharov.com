/** A round played again from what is written of it, every tick of it kept to be looked at in any order. */
import { pick } from '@/kernel/shared/lib/collections';

import { fingerprintOf, playedBack, type Take } from './record';
import { type Moment, type Ongoing, roundFrom } from './round';

export type Film = Ongoing & {
  /** Every tick there is so far, the start first; none while the revenants are still coming. */
  moments: readonly Moment[];
  /** Runs on for `ms` milliseconds at the most; whether it has come to the end. */
  run: (ms: number) => boolean;
  /** Whether it ended where the round did; true till it has ended. The revenants of another version of the game may go another way. */
  isTrue: () => boolean;
};

export function filmOf(take: Take): Film {
  const round = roundFrom(take);
  const next = playedBack(take.changes);
  const moments: Moment[] = [];
  const isDone = (): boolean => moments.length > take.tickCount;
  return {
    ...pick(round, 'moment'),
    moments,
    run: (ms) => {
      const till = performance.now() + ms;
      if (!round.settle(ms)) return false;
      if (moments.length === 0) moments.push(round.moment());
      while (!isDone() && performance.now() < till)
        moments.push(round.tick(next()));
      return isDone();
    },
    isTrue: () => !isDone() || fingerprintOf(round.moment()) === take.ended,
  };
}
