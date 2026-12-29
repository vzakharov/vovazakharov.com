/**
 * A mouse, peeking out of its door or running to another: its way over the
 * grass, where on it the mouse is at each moment, and the paint. Which door it
 * runs to, and when, is `mice-run`'s.
 */

export { mouseHead } from './model/mouse-head';
export {
  courseOf,
  hop,
  runAt,
  type RunEnd,
  type RunMoment,
  type Runner,
  runnerAt,
  type RunOpening,
} from './model/mouse-run-clock';
export {
  facingAlong,
  type RunPath,
  runPathLength,
  sideOf,
} from './model/mouse-run-course';
export { paintMouse, paintRunner } from './ui/draw-mouse';
