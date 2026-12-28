/**
 * A view spelled out: the world, place, gaze and hour a hash names, the eye put
 * there, and the link and figures that let someone else see the same. How the
 * eye moves is `eye`'s.
 */

export { eyeOfPose, placeOfEye } from './lib/eye-pose';
export {
  formatPlace,
  type InWorld,
  parsePlace,
  type Pose,
} from './lib/place-hash';
export { shareLink, type Where, whereFields } from './lib/where-line';
