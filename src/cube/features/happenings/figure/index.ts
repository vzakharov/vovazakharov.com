/**
 * The one body every player and mannequin is seen in: its joints, and how it
 * holds itself standing, walking or running. Lengths are in room sides, angles
 * in radians.
 */

export { type Arm, ARM_DOWN, mixed } from './model/arm';
export {
  bodyOf,
  type Dress,
  DUMMY,
  type Faced,
  figureAt,
  GROWN,
  type Joints,
  type Leg,
  onSkull,
  reachOf,
  type Stance,
  type StoodIn,
  TRUNK,
  type UpperHalf,
} from './model/body';
export {
  type Afoot,
  type Gait,
  IDLING,
  strideOf,
  type Swift,
} from './model/gait';
