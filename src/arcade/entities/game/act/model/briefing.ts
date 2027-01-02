import type { Ticked } from '@/kernel/shared/typings';

import { PAD } from '@/arcade/shared/pad';

import type { Place } from './run';

/** What stands before a game: the card that tells of it and of all inside it, or, on a board just come into, a reminder. */
type Notice = Ticked & {
  tells: 'card' | 'reminder';
};

/**
 * What a play's games are begun with. The card comes up the first time a game
 * is on that is behind no door, and stays until whoever plays presses the
 * button; what a door leads to they have read of there, and are reminded of the
 * first time they are inside, until they press anything.
 */
export type Briefing<Act> = {
  /** `place` is on the glass from now. */
  turnTo: (place: Place<Act>) => void;
  /**
   * What of a tick's `input` is the game's; null while a notice is up. A press
   * that was begun before a notice, and a button that put one away, is none of
   * the game's until it is let go.
   */
  pass: (input: number) => number | null;
  /** What is up, and for how many ticks it has been; null for nothing. */
  up: () => Readonly<Notice> | null;
};

/** Ticks a reminder hears nothing: whoever has come by it had their hands full. */
const DEAF = 12;

const ANYTHING = ~0;

/** What each is put away by, as `PAD`'s bits. */
const HEARD = { card: PAD.button, reminder: ANYTHING };

export function briefingOf<Act>(): Briefing<Act> {
  const read = new Set<Act>();
  let up: Notice | null = null;
  /** What of what is held is none of the game's, nor of the notice's. */
  let spent = 0;
  return {
    turnTo: ({ act, out }) => {
      if (read.has(act)) return;
      read.add(act);
      up = { tells: out === null ? 'card' : 'reminder', ticks: 0 };
      spent = ANYTHING;
    },
    pass: (input) => {
      spent &= input;
      if (up !== null) {
        up.ticks += 1;
        const isDeaf = up.tells === 'reminder' && up.ticks <= DEAF;
        const isRead = !isDeaf && (input & ~spent & HEARD[up.tells]) !== 0;
        if (isDeaf || isRead) spent = input;
        if (!isRead) return null;
        up = null;
      }
      return input & ~(spent & PAD.button);
    },
    up: () => up,
  };
}
