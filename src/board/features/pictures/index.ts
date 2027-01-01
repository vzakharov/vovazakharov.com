/**
 * A board's pictures at the sizes they are served in, so what a browser decodes
 * is bounded by its screen rather than by the board. Which pictures a board has
 * is `filing`'s.
 */

export {
  type PictureSizes,
  rungFor,
  servedPicture,
  sizeOf,
} from './lib/ladder.ts';
