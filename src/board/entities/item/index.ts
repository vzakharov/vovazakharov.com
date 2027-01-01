/**
 * What can stand on a board: a sticky, a zone, an image, a text, or a line
 * between two of them; and how two copies of a board become one, the newer of
 * each item winning and a deletion outlasting any older copy.
 */

export {
  type Item,
  itemSchema,
  type LineItem,
  mergeItems,
  newerThan,
  parseDbRow,
  type PlacedItem,
  type Spiralled,
  SPIRALS,
  STICKY_COLORS,
  TEXT_SIZES,
  type Weighted,
} from './model/item.ts';
