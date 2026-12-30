/**
 * What a creature's code is given of an instant of its night, and what it
 * answers with.
 */

export { type During, eachNight, type WithRounds } from './model/nights';
export {
  atHome,
  type CreatureAct,
  type CryOfNight,
  type LastingAct,
  type NightScene,
  type OnSheet,
  type OutAllNight,
  type OverPan,
} from './model/scene';
export { fromSheet, offSheet, PAPER_PIXEL } from './model/sheet';
export { type Cried, secondOf, soundingAt } from './model/sounding';
