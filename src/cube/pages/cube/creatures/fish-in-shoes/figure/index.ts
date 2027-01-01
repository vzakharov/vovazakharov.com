/**
 * The fish and its shoes as they look, in the sheet's own units: how it can
 * hold itself, its parts, and where they are in a room. What it does is `acts`.
 */

export { FISH_PENS, GROUND, LEGS_ROOT, type Placing } from './drawing';
export {
  bodyPlacing,
  type Fish,
  FISH_PER_UNIT,
  fishOf,
  type Foot,
  footPlacing,
  type Gesture,
  gestured,
  HIPS_HIGH,
  type Limb,
  MOUTH_CORNER,
  onShoe,
  type Posing,
  rootOf,
  type Stance,
  STANCE_DRAWN,
  type Stands,
  swayed,
  upAndBack,
  type WithPerUnit,
} from './fish';
export {
  BOTH_LEGS,
  LACED_UP,
  type Leg,
  type OfLeg,
  SHOES,
  type Tied,
  type UnheldShoe,
} from './shoe';
