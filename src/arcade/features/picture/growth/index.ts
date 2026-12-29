/**
 * What pictures of creatures and things are built from: shapes in a square from
 * -1 to 1 each way, y down, each laid over the ones before it. Turning a plan
 * of them into dots is `sprites`'.
 */

export { THINGS } from './config/things';
export {
  type Changed,
  type Eyed,
  EYES,
  eyesAt,
  type Facing,
  type Growth,
  type Plan,
  type Pose,
} from './model/growth';
export {
  about,
  area,
  bead,
  box,
  keeled,
  limb,
  mottle,
  oval,
  type Part,
  type Point,
  poly,
  twin,
  within,
} from './model/parts';
