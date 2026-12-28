/**
 * A player's own sheets of paper, as the page has them: what is drawn on each,
 * kept in their browser until it is pinned up, which one is out before them,
 * and how a pile of them looks. Drawing on it is `jotter`'s; the strokes, the
 * ink and the paper's creases are `paper`'s.
 */

export { PaintedCanvas } from './ui/painted-canvas';
export { SheetPile } from './ui/sheet-pile';
export { jottedOn, jottings, useJotted } from './ui/use-jotted';
export {
  type Going,
  type Jotting,
  SHEET_KEY,
  type SheetOut,
  type SheetShown,
  useSheet,
} from './ui/use-sheet';
