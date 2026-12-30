import type { CarriedSheet, Drawing } from '@/cube/shared/backend-protocol';
import { sheetKey } from '@/cube/entities/world';
import type { WithDrawing } from '@/cube/features/paper';

import { type Drawn, type Jotted, UNDRAWN } from './jottings';

/** One of a player's own sheets of paper. */
export type OwnSheet = { sheet: CarriedSheet };

/** A sheet to be pinned up, and what is drawn on it. */
export type Put = OwnSheet & { strokes: Drawing };

/** What has `sheet` out in place of the one that is. */
export type Swapping = { onSwap: (sheet: CarriedSheet) => void };

/** Sheets of paper nothing tells apart, the one on `top` and how many there are: one that is drawn on or a cubon's, or all others that are blank. */
export type Pile = WithDrawing & { top: CarriedSheet; sheets: number };

/** All of a player's sheets, in piles. */
export type WithPiles = { piles: readonly Pile[] };

const isDrawnOn = (drawn: Drawn, sheet: CarriedSheet): boolean =>
  drawn.has(sheetKey(sheet));

/** Which of `sheets`, a player's in the order they found them, is on top: the one that was out last, until a newer comes. */
export function sheetOnTop(
  sheets: readonly CarriedSheet[],
  { raised }: Jotted,
): CarriedSheet | null {
  const newest = sheets.at(-1);
  if (newest === undefined) return null;
  if (raised?.newest !== sheetKey(newest)) return newest;
  return sheets.find((own) => sheetKey(own) === raised.sheet) ?? newest;
}

/**
 * Which of `sheets` to have out where one can be pinned: the one on top, or,
 * that being blank, the newest drawn on, if any is. One their player may not
 * pin there, by `isGood`, waits for those they may.
 */
export function sheetToPin(
  all: readonly CarriedSheet[],
  jotted: Jotted,
  isGood: (sheet: CarriedSheet) => boolean,
): CarriedSheet | null {
  const good = all.filter((own) => isGood(own));
  const sheets = good.length === 0 ? all : good;
  const top = sheetOnTop(sheets, jotted);
  if (top === null || isDrawnOn(jotted.drawn, top)) return top;
  return sheets.findLast((own) => isDrawnOn(jotted.drawn, own)) ?? top;
}

/** A player's `sheets` in piles: each one drawn on or a cubon's by itself, in the order they were found, and then the blank ones. */
export function pilesOf(
  sheets: readonly CarriedSheet[],
  jotted: Jotted,
): Pile[] {
  const { drawn } = jotted;
  const isAlone = (own: CarriedSheet): boolean =>
    own.cubon !== undefined || isDrawnOn(drawn, own);
  const blank = sheets.filter((own) => !isAlone(own));
  const out = sheetOnTop(sheets, jotted);
  const top = blank.find((own) => own === out) ?? blank.at(-1);
  return [
    ...sheets
      .filter((own) => isAlone(own))
      .map((own) => ({
        top: own,
        sheets: 1,
        drawing: drawn.get(sheetKey(own)) ?? UNDRAWN,
      })),
    ...(top === undefined
      ? []
      : [{ top, sheets: blank.length, drawing: UNDRAWN }]),
  ];
}
