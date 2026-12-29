/**
 * A mouse's run against its own clock, in seconds: what the mouse is doing at
 * each moment, from the peek in its own doorway to the other door shutting
 * behind it, and how long that takes.
 */

export {
  type InLeg,
  type Opened,
  RUN_LEAST,
  runAt,
  type RunCourse,
  runDuration,
  type RunEnd,
  type RunLeg,
  type RunOpening,
} from './model/mouse-run-clock';
export type { PeekingOut } from './ui/draw-mouse';
