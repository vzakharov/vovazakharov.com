/**
 * What a creature's code is given of an instant of its night, and what it
 * answers with.
 */

export {
  type DeedOf,
  type During,
  eachNight,
  eachPlannedNight,
  type InOrder,
  type NightOf,
  outOfPaper,
  type PlannedOf,
  type RoundOf,
  spreadOver,
  type WhichStay,
  type WithRounds,
} from './model/nights';
export {
  atHome,
  type CreatureAct,
  type CryOfNight,
  type FloodAct,
  type LastingAct,
  type NightScene,
  type OnSheet,
  type OutAllNight,
  type OverPan,
} from './model/scene';
export {
  fromSheet,
  JUST_OFF,
  lineLeaves,
  offSheet,
  PAPER_PIXEL,
  PAPER_UNIT,
  PICTURE_MIDDLE,
  SHEET_MIDDLE,
} from './model/sheet';
export { type Cried, secondOf, soundingAt } from './model/sounding';
