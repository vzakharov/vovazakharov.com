/**
 * What a machine looks like: its glass at any moment, the sign over it, and the
 * light it throws on what is near. The look comes from the game's design and
 * the machine's dice.
 */

export { CHIPS } from './hardware';
export { VIEWS } from './kit';
export type { Listing, Mark, Scene } from './scene';
export { PAGE_STANDS } from './screens';
export {
  type Guise,
  guiseOf,
  type Leaflet,
  leafletOf,
  paintBoot,
  paintFault,
  passing,
  type Picture,
  pictureOf,
  type WithPicture,
} from './show';
export type { Glyphs, WithGlyphs } from './type';
