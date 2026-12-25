import type { Sized } from '@/kernel/shared/typings';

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
 * What is written on the back of every sheet, a rhyme of two lines, each going
 * on in a second row.
 */
const WRITTEN = [
  { text: 'Hang what you draw', from: 0 },
  { text: 'where one sits all alone:', from: 1.6 },
  { text: 'by morning it may', from: 0 },
  { text: 'have a life of its own.', from: 1.6 },
] as const;

/** A capital, and from one row to the next in capitals: small, for whoever looks. */
const CAP = 25;
const ROW_EVERY = 1.9;
/** Where the first row begins, in the units a sheet is drawn on by, and how it slopes. */
const AT = { left: 96, top: 640, tilt: -0.045 };
const NIB = 2.2;
const PENCIL = 'rgb(92 88 84 / 62%)';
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
  context.save();
  context.scale(width / JOTTED_ON.wide, height / JOTTED_ON.tall);
  context.translate(AT.left, AT.top);
  context.rotate(AT.tilt);
  const lines = WRITTEN.flatMap(({ text, from }, row) =>
    placedAt(strokes(text, LATIN), 1, from, -row * ROW_EVERY),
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
