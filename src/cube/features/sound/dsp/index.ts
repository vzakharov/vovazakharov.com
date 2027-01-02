/**
 * What the cube's sounds are made with: seeded noise, things that ring when
 * struck, loops with no seam, and rendering a few milliseconds at a time so
 * that no frame waits.
 */

export { bubbling } from './lib/bubbles';
export {
  chance,
  CYCLE,
  dying,
  dyingEach,
  noiseOf,
  type Resonant,
  ringing,
  sampled,
  samplesIn,
  sampling,
  type Sounding,
  type Struck,
  swell,
} from './lib/dsp';
export { folded, heardAt, type Loop, turning, whole } from './lib/loop';
export { atOnce, deferred, isWhole, piecework } from './lib/piecework';
export { filterOf } from '@/sound/shared/signal';
