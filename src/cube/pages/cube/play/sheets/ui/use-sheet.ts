import { useCallback, useRef, useState } from 'react';

import type { WithOnClose } from '@/kernel/shared/typings';

import type { CarriedSheet } from '@/cube/shared/backend-protocol';
import { useKeyPress } from '@/cube/shared/lib/key-press';
import type { Room } from '@/cube/entities/world';
import { pinPriceOf } from '@/cube/features/cubons';
import { useTold, world } from '@/cube/widgets/session';

import {
  type OwnSheet,
  sheetOnTop,
  sheetToPin,
  type Swapping,
} from '../lib/piles';
import { jottedOn, jottings } from './use-jotted';
import type { SheetHeld, SheetHooks, SheetLaid } from './walk-sheet';

/** The key that brings the sheet on top out and puts it away, by the letter it types and by position. */
export const SHEET_KEY = 'J';
const KEY = `Key${SHEET_KEY}`;

/** A sheet of the player's before them, and whether it has been put away, and is shown until the hands have it to take down. */
export type Going = OwnSheet & { isLeaving: boolean };

/** The sheet before the player, which can be pinned in the restroom `pinIn` where that is not null. */
export type SheetOut = Going & { pinIn: Room | null };

/** Has `sheet` out to jot on, or, for null, the one on top. */
export type Jotting = { onJot: (sheet: CarriedSheet | null) => void };

/** How the paper the page has out is, by the word of the scene, and what tells the scene how it lies. */
export type InScene = {
  how: SheetHeld;
  lay: (laid: SheetLaid | null) => void;
};

/** Paper out before the player, and its being put away. */
export type PaperOut = WithOnClose & InScene;

/** What the page has of the sheet out, and what has another out in its place. */
export type SheetShown = PaperOut & Swapping;

/** The sheet to have out on floor `n`, where one can be pinned, or, for null, anywhere else; null for a player with none. */
function nextOut(n: number | null): CarriedSheet | null {
  const { purse } = world.told();
  if (purse === null) return null;
  const { sheets, balance } = purse;
  const jotted = jottings.jotted();
  if (n === null) return sheetOnTop(sheets, jotted);
  return sheetToPin(
    sheets,
    jotted,
    (own) => (pinPriceOf(own, n) ?? Infinity) <= balance,
  );
}

/**
 * Which of the player's sheets of paper is before them, the body held still by
 * `hold` while one is. The key brings one out wherever they stand, unless
 * something else holds the body, which `isHeld` tells, or they have none.
 * `hooks` are the walk's, and never change, nor does `jot`.
 */
export function useSheet(
  hold: (still: boolean) => void,
  isHeld: () => boolean,
) {
  const hasSheet = (useTold().purse?.sheets ?? []).length > 0;
  const [sheet, setSheet] = useState<SheetOut | null>(null);
  const [how, setHow] = useState<SheetHeld>('flat');
  const [pins, setPins] = useState(0);
  const laidRef = useRef<SheetLaid | null>(null);
  const lay = useCallback((laid: SheetLaid | null): void => {
    laidRef.current = laid;
  }, []);
  const [hooks] = useState<SheetHooks>(() => ({
    laid: () => laidRef.current,
    setSheetHeld: setHow,
    drawnOn: jottedOn,
    toPin: nextOut,
    spend: (spent) => {
      jottings.draw(spent, []);
      setPins((before) => before + 1);
    },
  }));
  const jot = useCallback(
    (pinIn: Room | null, asked: CarriedSheet | null = null): void => {
      const next = asked ?? nextOut(pinIn?.n ?? null);
      if (next === null) return;
      jottings.raise(next, world.told().purse?.sheets ?? []);
      hold(true);
      setSheet({ sheet: next, pinIn, isLeaving: false });
      // Another may be up in the hands, to be taken down first.
      setHow((was) => (was === 'up' ? 'coming' : was));
    },
    [hold],
  );
  const pinIn = sheet?.pinIn ?? null;
  const onSwap = useCallback(
    (next: CarriedSheet): void => {
      jot(pinIn, next);
    },
    [jot, pinIn],
  );
  const onClose = useCallback((): void => {
    hold(false);
    setSheet((was) => was && { ...was, isLeaving: true });
  }, [hold]);
  // Forgotten for good, since `how` tells of a cubon too: one put away and only
  // hidden would be back over the next cubon to be up in the hands.
  if (sheet?.isLeaving === true && how !== 'up') setSheet(null);
  const toggle = useCallback((): void => {
    if (sheet?.isLeaving === false) onClose();
    else if (hasSheet && !isHeld()) jot(null);
  }, [sheet, hasSheet, isHeld, jot, onClose]);
  useKeyPress(KEY, toggle);
  return {
    hasSheet,
    out: sheet,
    shown: { how, lay, onSwap, onClose },
    hooks,
    jot,
    /** How many of them the player has pinned up so far. */
    pins,
  };
}
