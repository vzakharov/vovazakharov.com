import { pick } from '@/kernel/shared/lib/collections';
import type { CanDispose } from '@/kernel/shared/typings';

import type { Glass } from '@/arcade/shared/glass';
import { type Lasting, pressesRead, TICKS } from '@/arcade/entities/game';

import { followed } from './following';
import type { Held } from './held';
import type { Heard } from './machine';
import { seatAt, voiceIn } from './plays';
import { sessionOf } from './session';

/** Somebody else's play, run here a moment behind them by what they press. */
export type Fed = Lasting &
  CanDispose & {
    /** Takes in the `presses` that follow those it has, the play having run `until` so many ticks by them all. */
    feed: (presses: readonly number[], until: number) => void;
    /**
     * Runs on by `seconds`. Where it is far behind it is wound on in silence,
     * by no more than `atMost` milliseconds of its page's time.
     */
    run: (seconds: number, atMost: number) => void;
    /** Whether all of it that is known has been run. */
    isCaughtUp: () => boolean;
    /** Has it sound through `heard` from now on; what comes back stops that. */
    hear: (heard: NonNullable<Heard>) => () => void;
    paint: (glass: Glass) => void;
  };

/** A play at a machine that has what is `held`, its luck thrown from `seed`. */
export function fedTo(held: Held, seed: number): Fed {
  const presses: number[] = [];
  const hands = pressesRead(presses);
  let heard: Heard = null;
  const session = sessionOf({
    ...seatAt(held, false).seat,
    seed,
    voiceOf: (act) => voiceIn(heard, act),
  });
  let known = 0;
  /** How many ticks into it whoever watches is. */
  let at = 0;
  return {
    ...pick(session, 'standing', 'ticks', 'isLost', 'isOver', 'paint'),
    feed: (more, until) => {
      presses.push(...more);
      known = Math.max(known, until);
    },
    run: (seconds, atMost) => {
      at = followed(at, known, seconds * TICKS);
      session.reach(at / TICKS, hands, atMost);
    },
    isCaughtUp: () => session.ticks() >= Math.floor(known),
    hear: (through) => {
      heard = through;
      session.hush();
      return () => {
        // It may be heard somewhere else by now.
        if (heard !== through) return;
        heard = null;
        session.hush();
      };
    },
    dispose: session.hush,
  };
}
