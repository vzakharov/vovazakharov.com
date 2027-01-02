import type { Seeded, WithText } from '@/kernel/shared/typings';

import { PAD } from '@/arcade/shared/pad';

/** One past every bit of `PAD` together. */
export const PANEL = 2 * PAD.button;

/**
 * What was held on the panel tick by tick, as its changes alone: each is how
 * many ticks after the last one it came, times `PANEL`, and the bits held from
 * then on. Nothing is held before the first.
 */
export type Presses = readonly number[];

type Pressed = { presses: Presses };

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

/** What is held on the panel, tick by tick at a call. */
export type Hands = () => number;

/** Reads back the presses `next` gives one by one, undefined while there is none to give yet. */
function handsBy(next: () => number | undefined): Hands {
  let coming: number | undefined;
  let held = 0;
  /** Ticks since the last change. */
  let since = 0;
  return () => {
    coming ??= next();
    if (coming !== undefined && Math.floor(coming / PANEL) <= since) {
      [held, since] = [coming % PANEL, 0];
      coming = undefined;
    }
    since += 1;
    return held;
  };
}

/** Reads `presses` back; more may be put at its end meanwhile. */
export function pressesRead(presses: Presses): Hands {
  let nth = 0;
  return handsBy(() => {
    const next = presses[nth];
    if (next !== undefined) nth += 1;
    return next;
  });
}

/** Presses that are read as they come, and forgotten once they are. */
export type Feeding = {
  /** Takes in `more`, which follow those it has. */
  feed: (more: Presses) => void;
  hands: Hands;
  /** How many are yet to be read. */
  unread: () => number;
};

export function pressesFed(): Feeding {
  const parts: Presses[] = [];
  /** How many of the first part have been read. */
  let nth = 0;
  let unread = 0;
  return {
    feed: (more) => {
      if (more.length === 0) return;
      parts.push(more);
      unread += more.length;
    },
    hands: handsBy(() => {
      const [part] = parts;
      if (part === undefined) return;
      const next = part[nth];
      nth += 1;
      unread -= 1;
      if (nth === part.length) {
        parts.shift();
        nth = 0;
      }
      return next;
    }),
    unread: () => unread,
  };
}
