/**
 * A picture before it has colours: a grid of dots, each the number of an ink,
 * and the ways to draw on one or lay one over another. Ink 0 lets what is under
 * it show. The colour an ink comes to is `colour`'s.
 */

export { edgesOf } from './lib/edges';
export {
  inkInRow,
  type Laid,
  lay,
  layStretched,
  type WithInkRow,
} from './lib/lay';
export {
  cheapest,
  clamp,
  cycled,
  noise,
  screenAt,
  speckle,
  TURN,
} from './lib/noise';
export {
  type Box,
  type Canvas,
  canvasOf,
  dot,
  fill,
  frame,
  inkAt,
  line,
  polygon,
  type Wiry,
} from './model/canvas';
export type { Span } from '@/arcade/shared/glass';
export type { Point as Spot } from '@/scene/shared/lib/plane';
