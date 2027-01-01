/**
 * What can stand on a board: a sticky, a zone, an image, a text, or a line
 * between two of them. Which file each is kept in is `filing`'s, and how it
 * looks `drawing`'s.
 */

export {
  type Item,
  itemSchema,
  type LineItem,
  type PlacedItem,
  type Spiralled,
  SPIRALS,
  STICKY_COLORS,
  TEXT_SIZES,
  type Weighted,
} from './model/item.ts';
