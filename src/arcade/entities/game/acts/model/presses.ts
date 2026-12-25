import type { Seeded, WithText } from '@/kernel/shared/typings';

import { PAD } from '../../engine';

/** One past every bit of `PAD` together. */
const PANEL = 2 * PAD.button;

/**
 * What was held on the panel tick by tick, as its changes alone: each is how
 * many ticks after the last one it came, times `PANEL`, and the bits held from
 * then on. Nothing is held before the first.
 */
export type Presses = readonly number[];

export type Pressed = { presses: Presses };

/** A play, to have over again to the bit: its game's sentence, its seed and its presses. */
export type Replayable = WithText & Seeded & Pressed;

/** Presses as a play makes them. */
export type Pressing = Pressed & {
  /** Notes what the next tick was given. */
  note: (input: number) => void;
};

export function pressing(): Pressing {
  const presses: number[] = [];
  let held = 0;
  /** Ticks since the last change. */
  let since = 0;
  return {
    note: (input) => {
      if (input !== held) {
        presses.push(since * PANEL + input);
        [held, since] = [input, 0];
      }
      since += 1;
    },
    presses,
  };
}

/** Reads `presses` back, one tick at a call; more may be put at its end meanwhile. */
export function pressesRead(presses: Presses): () => number {
  let nth = 0;
  let held = 0;
  /** Ticks since the last change. */
  let since = 0;
  return () => {
    const next = presses[nth];
    if (next !== undefined && Math.floor(next / PANEL) <= since) {
      [held, since] = [next % PANEL, 0];
      nth += 1;
    }
    since += 1;
    return held;
  };
}
