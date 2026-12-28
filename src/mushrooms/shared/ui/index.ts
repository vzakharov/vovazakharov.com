<<<<<<< HEAD
/**
 * How the meadow is drawn: its colours by day and at dusk, an ink line that is
 * thicker away from the light, shadows, the haze of distance, and the disc a
 * button stands on.
 */

export {
  type AtRatio,
  faceFrame,
  onPixels,
  type Span,
  SUPERSAMPLE,
} from './baking';
=======
export { type AtRatio, faceFrame, type Span, SUPERSAMPLE } from './baking';
>>>>>>> origin/main
export { type Dusked, hazeTone } from './haze-tone';
export {
  type CircleFigure,
  containsCircle,
  containsOutline,
  type Graphic,
  type TappedFigure,
  type WithCircleHit,
} from './hit-areas';
export {
  DISC_DROP,
  DISC_SHADOW_ALPHA,
  discInk,
  drawDisc,
  iconLighting,
} from './icon-disc';
export {
  awayAngle,
  facingArc,
  type Hairlined,
  inkFor,
  innerInk,
  type Lighted,
  type Lighting,
  lineInk,
  litSide,
  TAPER,
  taperedLine,
  upward,
  weightedOutline,
} from './ink';
export { PALETTE } from './palette';
export { DUSK, DUSK_WASH_DEEPEST } from './palette-dusk';
export {
  box,
  type Brush,
  fillShape,
  inkedDisc,
  inkedFill,
  inkUnder,
  ovalArc,
  paintCastShadow,
  paintShadow,
  petal,
  type Place,
  strokeLine,
  strokeShape,
  strokeTapered,
  type WithGraphics,
} from './shapes';
