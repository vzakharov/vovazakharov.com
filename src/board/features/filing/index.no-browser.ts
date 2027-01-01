/**
 * A board in its files: a YAML document for the board and one per zone, with
 * the pictures and icons beside them, and which file each item belongs in. What
 * an item may be is `item`'s.
 */

export {
  boardNames,
  ICONS,
  iconsOf,
  IMAGES,
  imagesOf,
  readBoardFiles,
  readItems,
  readTitle,
} from './lib/board-dir.ts';
export { decodeMarks, type Mark } from './lib/board-file.ts';
export {
  boardAddress,
  boardDir,
  boardFile,
  nameOf,
  refiled,
} from './lib/board-files.ts';
