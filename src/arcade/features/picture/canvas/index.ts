export { edgesOf } from './lib/edges';
export { inkInRow, type Laid, lay, layStretched } from './lib/lay';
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
export type { Span, WithTall, WithWide } from '@/arcade/shared/glass';
export type { Point as Spot } from '@/scene/shared/lib/plane';
