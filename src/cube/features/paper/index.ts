/**
 * What is on a sheet of paper: the strokes a pen leaves, in the sheet's own
 * units, `JOTTED_ON`, the creases, a print, the drawings and notes on restroom
 * walls. Which sheet is out is `sheets`'; the pointer that draws is `jotter`'s.
 */

export { awayNote } from './lib/away-note';
export type {
  DrawingOf,
  DrawnThere,
  WithDrawing,
  WithDrawingOf,
  WithHung,
} from './lib/drawings';
export { drawInk, drawPart, lastPoint, LOOKS_AHEAD } from './lib/ink';
export { placesOf } from './lib/ink-line';
export { drawInkedSheet } from './lib/inked-sheet';
export {
  added,
  bends,
  isOnSheet,
  leaving,
  lifted,
  moved,
  type Pass,
  roomLeft,
  type Spot,
  touched,
} from './lib/pen';
export type { Paints, Print, WithPrinted } from './lib/print';
export { drawSheetBack } from './lib/sheet-back';
export { drawSheet } from './lib/sheet-paper';
export { worldDrawings } from './ui/drawn-in';
