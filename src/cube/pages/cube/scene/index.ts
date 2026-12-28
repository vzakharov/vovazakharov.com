/**
 * The walk's running picture on the page's canvas: frame after frame, the eye
 * where the walk puts it, the rooms rebuilt as it goes, the other players in
 * them, at the quality chosen. What moves the eye is `play`'s; the scenes that
 * carry the camera outdoors are `player`'s.
 */

export {
  type Clocked,
  type Counted,
  type CubeScene,
  type Moving,
  type OutsideEye,
  type Refreshing,
  visitors,
  type WithOffHook,
} from './contract';
export { QUALITY_KEY, type QualityWay } from './quality';
export { mountCube } from './view';
