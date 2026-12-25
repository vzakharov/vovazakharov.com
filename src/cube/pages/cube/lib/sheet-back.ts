import type { Sized } from '@/kernel/shared/typings';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import { JOTTED_ON } from '@/cube/shared/backend-protocol';
import {
  LATIN,
  paintStrokes,
  type Pen,
  placedAt,
  scrawled,
  strokes,
} from '@/cube/shared/lettering';

import { drawSheet, type Papering } from './sheet-paper';

/**
 * What may be written on the back of a haunted sheet: nursery rhymes of two
 * lines, each line going on in a second row. A rhyme tells a tale, and leaves
 * what to do with a sheet for whoever reads it to see.
 */
export const SHEET_RHYMES = [
  ['Drawn at seven,', 'hung at nine,', 'up by morning,', 'thing of thine.'],
  ['Paper lady,', 'pinned up tight,', 'went out walking', 'in the night.'],
  ['Kitty, kitty,', 'by the loo,', 'who was it that', 'pencilled you?'],
] as const;

const Back = roll.struct({
  rhyme: roll.pick(SHEET_RHYMES.length),
  /** How far down the sheet it begins, in the units a sheet is drawn on by, and how it slopes. */
  down: roll.uniform(350, 520),
  tilt: roll.uniform(-0.07, 0.02),
});

const word = pathHash('0');

const backOf = (sheet: string) =>
  rollWith(Back, (path) => word(`cube/sheet/${sheet}/back/${path}`));

/** The rhyme on the back of the sheet `sheet` names. */
export const rhymeOn = (sheet: string): (typeof SHEET_RHYMES)[number] =>
  SHEET_RHYMES[backOf(sheet).rhyme] ?? SHEET_RHYMES[0];

/** A capital, and from one row to the next in capitals. */
const CAP = 34;
const ROW_EVERY = 1.95;
/** Where a line begins, and how much further in it goes on, in capitals. */
const LEFT = 130;
const INDENT = 1.2;
const NIB = 2.6;
const PENCIL = 'rgb(78 74 72 / 75%)';
/** Whose hand it is in, one for every sheet there is. */
const HAND = 7;

/** Draws the back of the sheet `sheet` names, as wide and as tall as its face, over a canvas `sized`. */
export function drawSheetBack(
  context: Papering & Pen,
  sized: Sized,
  sheet: string,
): void {
  const { width, height } = sized;
  // Turned over from foot to head, so a crease at the head of its face is at the foot of this.
  context.save();
  context.translate(0, height);
  context.scale(1, -1);
  drawSheet(context, sized, sheet);
  context.restore();
  const { down, tilt } = backOf(sheet);
  context.save();
  context.scale(width / JOTTED_ON.wide, height / JOTTED_ON.tall);
  context.translate(LEFT, down);
  context.rotate(tilt);
  const lines = rhymeOn(sheet).flatMap((text, row) =>
    placedAt(
      strokes(text, LATIN),
      1,
      row % 2 === 0 ? 0 : INDENT,
      -row * ROW_EVERY,
    ),
  );
  paintStrokes(context, scrawled(lines, HAND), {
    leftPixel: 0,
    baseline: 0,
    pixelsPerUnit: CAP,
    nibPixels: NIB,
    inkColour: PENCIL,
  });
  context.restore();
}
