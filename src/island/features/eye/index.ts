/**
 * The player's eye over the planet: how it glides, climbs, turns and tilts, the
 * keys and fingers that move it, and the hint that it can look up or down. It
 * keeps from 2 metres to 20,000 km above the ground or the sea. Angles are in
 * radians, headings clockwise from north.
 */

export {
  type Eye,
  eyeAt,
  type GroundAt,
  headingOf,
  heightOverGround,
  type Intent,
  ISLAND_OPENING,
  MAX_HEIGHT,
  MIN_HEIGHT,
  openingOf,
  pointOf,
  seaHeightOf,
  step,
  STILL,
  withHeading,
  withHeight,
  withLook,
} from './model/eye';
export { lookHint } from './model/look-hint';
export {
  type HintShowing,
  latchHint,
  LOOK_HINT_FADE_SECONDS,
  LOOK_HINT_LIT_SECONDS,
  NO_HINT,
} from './model/look-hint-latch';
export { poseOf } from './model/pose';
export { bindEyeControls, type EyeControls } from './ui/eye-controls';
