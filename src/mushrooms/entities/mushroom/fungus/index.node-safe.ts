/**
 * The mushroom itself as outlines and colours: what species and genes make of
 * its stem, cap and gills, how it leans, and where on the cap an insect sits.
 * Where it stands in the meadow is `house`'s.
 */

export {
  type ChanterelleGenes,
  firstMushrooms,
  GENE_RANGES,
  hasTrumpet,
  HEAD_KIND,
  type HeadKind,
  type Mushroom,
  MUSHROOM_SPECIES,
  type MushroomGenes,
  mushroomGenes,
  type MushroomSeed,
  OPENING_SPECIES,
  type RussulaTone,
  type Species,
} from './body/index.node-safe';
export {
  capOnCanvas,
  capOutlines,
  capUnder,
  headOutlines,
  inkWidth,
  MUSHROOM_INK,
  stemOutline,
  TAP_PARTS,
  type TapArea,
  tapArea,
  toCanvas,
} from './body/index.node-safe';
export {
  capFrame,
  capSeat,
  maxReach,
  speciesHeight,
  speciesReach,
  type Splayed,
  splayed,
  stemAt,
  type StemStation,
} from './body/index.node-safe';
export {
  capBase,
  capSurface,
  CURVE_STEPS,
  frontSag,
  funnelHeight,
  rimWave,
  stemHalfWidth,
} from './body/index.node-safe';
export { mushroomLights } from './body/index.node-safe';
export { haloFor, mushroomTints } from './body/index.node-safe';
