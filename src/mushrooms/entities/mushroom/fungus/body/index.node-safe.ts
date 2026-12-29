/**
 * A mushroom's stem, cap and gills as curves, down to a chanterelle's ridges
 * and a russula's gill lines, with their tints and the shadow they cast. The
 * curves are in the mushroom's size, y up; the shadow is in pixels.
 */

export {
  MOUTH_LINE,
  mouthEdges,
  ridgeLines,
} from './model/chanterelle-outline';
export {
  type ChanterelleGenes,
  type DomeGenes,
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
  type PorciniGenes,
  type RussulaGenes,
  type RussulaTone,
  type Species,
} from './model/mushroom-genes';
export {
  capOnCanvas,
  capOutlines,
  capUnder,
  domeArc,
  footWidth,
  gillLines,
  headOutlines,
  inkWidth,
  MUSHROOM_INK,
  stemOutline,
  TAP_PARTS,
  type TapArea,
  tapArea,
  toCanvas,
} from './model/mushroom-outline';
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
} from './model/mushroom-pose';
export {
  capBase,
  capSurface,
  CURVE_STEPS,
  frontSag,
  funnelHeight,
  rimWave,
  stemHalfWidth,
} from './model/mushroom-profile';
export {
  type CapLight,
  capLight,
  mushroomLights,
  mushroomShadow,
  sideways,
} from './ui/mushroom-light';
export {
  haloFor,
  mushroomTints,
  porciniMargin,
  russulaCentre,
} from './ui/mushroom-tints';
