/**
 * The meadow's flowers: their genes, the note or drum each colour and shape
 * sounds, where they stand, and the paint. Which spots the child can plant on
 * is `plant-flower`'s, and playing them is `play-flowers`'s.
 */

export {
  type Flower,
  type FlowerColour,
  type FlowerGenes,
  flowerGenes,
  flowerHead,
} from './model/flower-genes';
export { shapeSeed } from './model/flower-planting';
export {
  FLOWER_SHAPES,
  type FlowerShape,
  type FlowerSound,
  PICKED_COLOURS,
  soundOf,
} from './model/flower-sounds';
export {
  isBeeSown,
  type Sown,
  type WithPlanted,
} from './model/planted-flowers';
export {
  drawFlower,
  type FlowerPainting,
  paintFlowerHead,
  paintFlowerLit,
  paintFlowerStem,
} from './ui/draw-flower';
export { type Folding, folding, type Shut } from './ui/flower-fold';
export { FLOWER_SWAY, laidFlower } from './ui/flower-layout';
export { flowerLight } from './ui/flower-light';
export { flowersOf, type Placed, type StandingFlower } from './ui/flower-plots';
export { FlowerRing, type Ringed } from './ui/flower-ring';
export { flowerTapReach } from './ui/flower-sight';
export { type FlowerPlotsLayout, standOf } from './ui/stand';
