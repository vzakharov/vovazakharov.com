/**
 * The running of a frame, whatever it shows: how often one is drawn, what it is
 * drawn into, and the GPU's time on each stage. A frame drawn a few pixels at a
 * time is `temporal`'s.
 */

export { cover } from './cover';
export { COVER } from './cover.shader.generated';
export { createHalver, levelsOf, type MipChain } from './mips';
export { PACED_RATE, pacedLoop } from './pace';
export {
  createPassTimer,
  heldTiming,
  type PassTimes,
  type Timed,
  type TimedGpu,
  timedOf,
  timesLine,
} from './pass-timer';
export {
  beginRepeat,
  encodeRepeats,
  type Repeat,
  repeatsOf,
  UNREPEATED,
} from './repeat';
export {
  createDepthTarget,
  DEPTH_FORMAT,
  type DepthTarget,
  type PassDrawer,
  SCENE_FORMAT,
} from './targets';
