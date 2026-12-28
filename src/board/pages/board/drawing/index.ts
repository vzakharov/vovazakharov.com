/**
 * A board's items as they are seen, each a little crooked, and always the same
 * way for the same id. Where the board is looked at from is `camera`'s; what a
 * pointer does to it is `canvas`'s.
 */

export {
  EDITABLE_FIELD,
  type LineItem,
  type LineLayers,
  markSelection,
  renderItems,
  renderLines,
} from './ui/render.ts';
