/**
 * The fish put together: how it can hold itself, and where its body and its
 * feet are in a room.
 */

export { type Fish, fishOf, type Limb } from './lib/fish';
export {
  bodyPlacing,
  FISH_PER_UNIT,
  type Foot,
  footPlacing,
  HIPS_HIGH,
  MOUTH_CORNER,
  onShoe,
  rootOf,
  type Stands,
  type WithPerUnit,
} from './lib/placing';
export {
  type Gesture,
  gestured,
  type Posing,
  type Stance,
  STANCE_DRAWN,
  swayed,
  upAndBack,
} from './lib/stance';
