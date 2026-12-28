import { useState } from 'react';

import type { Matchbox } from '@/cube/shared/backend-protocol';

/** The room of the matchbox in the player's hands, null where there is none. */
export type WithBoxOut = { out: string | null };

/** The player's matchboxes, in the order they found or refilled them, and which is out. */
export type WithBoxes = WithBoxOut & { boxes: readonly Matchbox[] };

/** What a walk tells of the matchbox in the hands. */
export type BoxHooks = {
  /** Hears whether the hands are before the eyes. */
  setHandsUp: (up: boolean) => void;
  /** Hears the room of the matchbox they have out, null where they have none. */
  setBoxOut: (room: string | null) => void;
  /** Hears a press of a matchbox's key. */
  showBoxes: () => void;
  /** Whether the box is to be out of the way of what the page shows. */
  isLowered: () => boolean;
};

/**
 * The matchbox in the hands as the page shows it, and `hooks`, the same ones
 * on every render, by which a walk tells of it. `presses` counts the presses of
 * a matchbox's key, each of which shows the row anew. `lower` has the box out
 * of the way until it is told otherwise.
 */
export function useMatchboxes() {
  const [isHandsUp, setIsHandsUp] = useState(false);
  const [out, setOut] = useState<string | null>(null);
  const [presses, setPresses] = useState(0);
  const [{ hooks, lower }] = useState(() => {
    let isLowered = false;
    const told: BoxHooks = {
      setHandsUp: setIsHandsUp,
      setBoxOut: setOut,
      showBoxes: () => {
        setPresses((count) => count + 1);
      },
      isLowered: () => isLowered,
    };
    return {
      hooks: told,
      lower: (next: boolean): void => {
        isLowered = next;
      },
    };
  });
  return { isHandsUp, out, presses, lower, hooks };
}
