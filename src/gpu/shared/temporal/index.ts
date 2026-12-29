/**
 * A frame drawn at one pixel in four, nine or sixteen and made whole from the
 * frames before it: which pixels each frame draws, and the pass that fills in
 * the rest.
 */

export {
  type InBlock,
  jitterOf,
  lowSizeOf,
  type Share,
  SHARES,
} from './phases';
export { createTemporalResolve } from './temporal-resolve';
