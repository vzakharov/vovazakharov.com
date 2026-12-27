/**
 * The mushroom itself, with nobody living in it: the four species and their
 * genes, its shape and the light on it, and the paint, with the marks of a
 * selected one. Its windows and door, and its place in the meadow, are
 * `house`'s.
 */

export {
  MUSHROOM_SPECIES,
  type MushroomGenes,
  mushroomGenes,
  type Species,
  type Spotted,
} from './body';
export {
  capOnCanvas,
  TAP_PARTS,
  type TapArea,
  tapArea,
  toCanvas,
} from './body';
export { capFrame, capSeat, splayed } from './body';
export { capSurface, CURVE_STEPS, curveSteps, stemHalfWidth } from './body';
export { type MushroomLights, mushroomLights } from './body';
export { type HazedGraphics } from './body';
export { drawMushroom, drawMushroomShadow } from './figure';
export {
  type AreaHit,
  MushroomSelection,
  type Puffing,
  type Selected,
} from './figure';
