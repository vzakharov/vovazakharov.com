/**
 * What is on a sheet of paper and how it gets there: the stroke a moving pen
 * leaves, its ink, the creased paper under it, and the drawings on the
 * restrooms' walls. Strokes are in the sheet's own units, `JOTTED_ON`, whatever
 * size it is painted. Which sheet is out is `sheets`'; the pointer that draws
 * is `jotter`'s.
 */

export type { DrawingOf, WithDrawing, WithHung } from './lib/drawings';
export { drawInk, drawPart, lastPoint, LOOKS_AHEAD } from './lib/ink';
export {
  added,
  isOnSheet,
  leaving,
  lifted,
  moved,
  type Pass,
  roomLeft,
  type Spot,
  touched,
} from './lib/pen';
export { drawSheetBack } from './lib/sheet-back';
export { drawSheet } from './lib/sheet-paper';
export { worldDrawings } from './ui/drawn-in';
