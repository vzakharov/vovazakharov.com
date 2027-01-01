/**
 * A board in its files: a YAML document for the board and one per zone, with
 * the pictures and icons beside them, read whole and written back by the key.
 * What an item may be is `item`'s.
 */

export {
  entries,
  ICONS,
  iconsOf,
  ifMissing,
  IMAGES,
  imagesOf,
  readBoardFiles,
  readItems,
  readTitle,
} from './lib/board-dir.ts';
export { decodeMarks, type Mark } from './lib/board-file.ts';
export {
  boardDir,
  type BoardFiles,
  decodeBoardFiles,
  writeBoardFiles,
} from './lib/board-files.ts';
export { readServed } from './lib/served.ts';
