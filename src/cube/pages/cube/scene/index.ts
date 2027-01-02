/**
 * The walk's running picture on the page's canvas, frame after frame, at the
 * quality chosen. What moves the eye is `play`'s; the scenes that carry the
 * camera outdoors are `player`'s.
 */

export {
  type Clocked,
  type Counted,
  type CubeOptions,
  type CubeScene,
  type Moving,
  type OutsideEye,
  type Refreshing,
  visitors,
  type WithOffHook,
  type WithVisitors,
} from './contract';
export { QUALITY_KEY, type QualityWay } from './quality';
export { mountCube } from './view';
