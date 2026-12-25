import { PAD } from '../../engine';

/**
 * The cards of a play's games: each comes up the first time its game is on, and
 * stays until whoever plays presses the button.
 */
export type Briefing<Act> = {
  /** `act` is on the glass from now. */
  turnTo: (act: Act) => void;
  /**
   * What of a tick's `input` is the game's; null while a card is up. A press
   * that was begun before a card, or that put one away, is none of the game's
   * until it is let go.
   */
  pass: (input: number) => number | null;
  /** How many ticks the card has been up; null for none. */
  upFor: () => number | null;
};

export function briefingOf<Act>(): Briefing<Act> {
  const read = new Set<Act>();
  let up: number | null = null;
  let isSpent = false;
  return {
    turnTo: (act) => {
      if (read.has(act)) return;
      read.add(act);
      [up, isSpent] = [0, true];
    },
    pass: (input) => {
      const isPressed = (input & PAD.button) !== 0;
      isSpent &&= isPressed;
      if (up !== null) {
        up += 1;
        if (!isPressed || isSpent) return null;
        [up, isSpent] = [null, true];
      }
      return isSpent ? input & ~PAD.button : input;
    },
    upFor: () => up,
  };
}
