/** How long after it comes the first of a press is sounded, in seconds: what a later message may be late by, and still be in time. */
const HELD_BACK = 0.1;

/** How much further behind a press may fall before its silences are cut short, and before all of it is, in seconds. */
const SLACK = 0.12;
const MOST = 1;

/** A stretch of a press: the second of it that it begins at, how many it lasts, and whether there is no sound in it. */
type Stretch = { at: number; lasts: number; isSilent: boolean };

/**
 * When each stretch of somebody's talk is to be sounded, by a clock of the
 * listener's. They follow each other as they were said; one that comes too late
 * for it holds back all that follow, and what a press has fallen behind by is
 * taken out of its silences.
 */
export function pacing() {
  /** When the press under way begins, if one is. */
  let begins: number | null = null;
  /** The second of it that is to come next. */
  let next = 0;
  /** When the last stretch there was ends. */
  let ends = -Infinity;

  return {
    /** When to sound `stretch`, told of at `now`; null where it is to be left out. */
    due: ({ at, lasts, isSilent }: Stretch, now: number): number | null => {
      // A press whose hush was lost, and another since.
      if (at < next) begins = null;
      next = at + lasts;
      if (begins === null || begins + at < now) {
        begins = Math.max(now + HELD_BACK, ends) - at;
      }
      const due = begins + at;
      const behind = due - now - HELD_BACK;
      if (behind > MOST || (isSilent && behind > SLACK)) {
        begins -= lasts;
        return null;
      }
      ends = due + lasts;
      return due;
    },
    /** The press is over: what comes next begins another. */
    end: (): void => {
      begins = null;
      next = 0;
    },
  };
}
