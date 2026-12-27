/**
 * How the puppet holds itself: a pose is where each joint is, a build the
 * body's proportions. Joints are in the puppet's own units from the base of the
 * neck, x right and y down; `L` and `R` are the viewer's. A named pose is for
 * the standard build until `fitted` to another.
 */

export {
  armOf,
  type Build,
  type Carriage,
  carried,
  fitted,
  heftOf,
  legOf,
  lerpPose,
  mapPose,
  palmOf,
  type Pose,
  type Reach,
  reaching,
  type Side,
  SIDES,
  SOLE,
  STANDARD_BUILD,
} from './model/pose';
export { type PoseName, POSES } from './model/poses';
