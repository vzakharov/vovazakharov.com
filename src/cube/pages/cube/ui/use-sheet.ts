import { useCallback, useState } from 'react';

import { useKeyPress } from '@/cube/shared/lib/key-press';
import type { Room } from '@/cube/entities/world';

import { useTold } from './use-world';

/** The key that brings the sheet out and puts it away, by the letter it types and by position. */
export const SHEET_KEY = 'J';
const KEY = `Key${SHEET_KEY}`;

/** The player's sheet of paper before them; it can be pinned in the restroom `pinIn` where that is not null. */
export type SheetOut = { pinIn: Room | null };

/** Has the sheet out, to jot on. */
export type Jotting = { onJot: () => void };

/**
 * Whether the player's sheet of paper is before them, the body held still by
 * `hold` while it is. Its key brings it out wherever they stand, unless
 * something else holds the body, which `isHeld` tells, or they have no sheet.
 */
export function useSheet(
  hold: (still: boolean) => void,
  isHeld: () => boolean,
) {
  const hasSheet = (useTold().purse?.sheet ?? null) !== null;
  const [out, setOut] = useState<SheetOut | null>(null);
  const jot = useCallback(
    (pinIn: Room | null): void => {
      hold(true);
      setOut({ pinIn });
    },
    [hold],
  );
  const putAway = useCallback((): void => {
    hold(false);
    setOut(null);
  }, [hold]);
  const toggle = useCallback((): void => {
    if (out !== null) putAway();
    else if (hasSheet && !isHeld()) jot(null);
  }, [out, hasSheet, isHeld, jot, putAway]);
  useKeyPress(KEY, toggle);
  return { hasSheet, out, jot, putAway };
}
