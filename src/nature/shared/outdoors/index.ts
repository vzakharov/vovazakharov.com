/**
 * What everything drawn outdoors has in common: the frame's eye, clock and
 * screen as one uniform block, always group 0, binding 0, and how far off the
 * sky is taken to be. The land out there is `world`'s.
 */

export {
  OUTDOOR_FRAME,
  OUTDOOR_FRAME_FLOATS,
  type OutdoorFrame,
  packOutdoorFrame,
} from './outdoor-frame';
export { OUTDOOR_STAGE } from './outdoor-stage.shader.generated';
export { FAR_METRES, SKY_METRES, STAGE_NUMBERS } from './stage-numbers';
