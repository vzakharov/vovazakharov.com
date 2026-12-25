import { useCallback, useRef, useState } from 'react';

import type { WithOnClose } from '@/kernel/shared/typings';

import { useKeyPress } from '@/cube/shared/lib/key-press';
import type { Room } from '@/cube/entities/world';

import { useTold } from './use-world';
import type { SheetHeld, SheetHooks, SheetLaid } from './walk-sheet';

/** The key that brings the sheet out and puts it away, by the letter it types and by position. */
export const SHEET_KEY = 'J';
const KEY = `Key${SHEET_KEY}`;

/** Whether the sheet has been put away, and is shown until the hands have it to take down. */
export type Going = { isLeaving: boolean };

/**
 * The player's sheet of paper before them; it can be pinned in the restroom
 * `pinIn` where that is not null.
 */
export type SheetOut = Going & { pinIn: Room | null };

/** Has the sheet out, to jot on. */
export type Jotting = { onJot: () => void };

/** What the page has of the sheet out: how it is, by the word of the scene, and what tells the scene how it lies. */
export type SheetShown = WithOnClose & {
  how: SheetHeld;
  lay: (laid: SheetLaid | null) => void;
};

/**
 * Whether the player's sheet of paper is before them, the body held still by
 * `hold` while it is. Its key brings it out wherever they stand, unless
 * something else holds the body, which `isHeld` tells, or they have no sheet.
 * `hooks` are the walk's, and never change.
 */
export function useSheet(
  hold: (still: boolean) => void,
  isHeld: () => boolean,
) {
  const hasSheet = (useTold().purse?.sheet ?? null) !== null;
  const [sheet, setSheet] = useState<SheetOut | null>(null);
  const [how, setHow] = useState<SheetHeld>('flat');
  const laidRef = useRef<SheetLaid | null>(null);
  const lay = useCallback((laid: SheetLaid | null): void => {
    laidRef.current = laid;
  }, []);
  const [hooks] = useState<SheetHooks>(() => ({
    laid: () => laidRef.current,
    setSheetHeld: setHow,
  }));
  const jot = useCallback(
    (pinIn: Room | null): void => {
      hold(true);
      setSheet({ pinIn, isLeaving: false });
    },
    [hold],
  );
  const onClose = useCallback((): void => {
    hold(false);
    setSheet((was) => was && { ...was, isLeaving: true });
  }, [hold]);
  const out = sheet?.isLeaving === true && how !== 'up' ? null : sheet;
  const toggle = useCallback((): void => {
    if (out?.isLeaving === false) onClose();
    else if (hasSheet && !isHeld()) jot(null);
  }, [out, hasSheet, isHeld, jot, onClose]);
  useKeyPress(KEY, toggle);
  return { hasSheet, out, shown: { how, lay, onClose }, hooks, jot };
}
