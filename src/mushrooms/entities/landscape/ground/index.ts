/**
 * What covers the meadow's ground: grass and mottles, the same again when the
 * eye walks back, the brow that far things sink behind, the grain of the land.
 * The bare ground under them is painted by `backdrop`.
 */

export {
  type Blade,
  type BrowBlade,
  browBlades,
  browFloor,
  browShown,
  drawBrow,
  nearFoot,
  type ShownBlade,
} from './ui/brow';
export { type Band, grainPixels, grainStrips } from './ui/grain';
export {
  BLADE_OVERHANG,
  downAt,
  paintSprouts,
  type Refusal,
  type Tuft,
  tuftColours,
  tuftSizeAt,
  type Turf,
  turfAt,
  type WithTuft,
} from './ui/grass';
export {
  type Cell,
  cellLawn,
  cellOf,
  cellSeed,
  cellTufts,
  type Lawn,
  LAWN_CELL,
  type LawnLayout,
  LiveLawn,
  regrowTufts,
  type Sprout,
  sproutOn,
  TUFTS_PER_CELL,
} from './ui/lawn';
export {
  fillMottles,
  type Mottle,
  MOTTLE_DEPTH,
  mottleIn,
  MOTTLES_PER_CELL,
  paintMottles,
  ringOf,
  shownAs,
  type ShownMottle,
  shownMottles,
  SOFT_EDGE,
} from './ui/mottles';
