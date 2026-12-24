/** A round played again from what is written of it, every tick of it kept to be looked at in any order. */
import { fingerprintOf, playedBack, type Take } from './record';
import { type Moment, roundFrom } from './round';

export type Film = {
  /** Every tick there is so far, the start first. */
  moments: readonly Moment[];
  /** Runs on for `ms` milliseconds at the most; whether it has come to the end. */
  run: (ms: number) => boolean;
  /** Whether it ended where the round did; true till it has ended. The avengers of another version of the game may go another way. */
  isTrue: () => boolean;
};

export function filmOf(take: Take): Film {
  const round = roundFrom(take);
  const next = playedBack(take.changes);
  let last = round.moment();
  const moments = [last];
  const isDone = (): boolean => moments.length > take.tickCount;
  return {
    moments,
    run: (ms) => {
      const till = performance.now() + ms;
      while (!isDone() && performance.now() < till) {
        last = round.tick(next());
        moments.push(last);
      }
      return isDone();
    },
    isTrue: () => !isDone() || fingerprintOf(last) === take.ended,
  };
}
