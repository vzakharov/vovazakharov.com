/**
 * What every species is painted with: its genes, the shape of its stem and cap,
 * the light on them, and the brush that fills and inks them. The whole mushroom
 * is painted by `figure`.
 */

export {
  MUSHROOM_SPECIES,
  type MushroomGenes,
  mushroomGenes,
  type Species,
  type Spotted,
} from './model/mushroom-genes';
export {
  capOnCanvas,
  TAP_PARTS,
  type TapArea,
  tapArea,
  toCanvas,
} from './model/mushroom-outline';
export { capFrame, capSeat, splayed } from './model/mushroom-pose';
export {
  capSurface,
  CURVE_STEPS,
  curveSteps,
  stemHalfWidth,
} from './model/mushroom-profile';
export { type MushroomLights, mushroomLights } from './ui/mushroom-light';
export {
  bySun,
  type HazedGraphics,
  inkStem,
  lightWith,
  type MushroomBrush,
  mushroomBrush,
  paintCapLight,
  paintStem,
  shadeWith,
  stemPoints,
} from './ui/mushroom-paint';
