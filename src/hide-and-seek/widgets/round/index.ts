/**
 * One round of the game: a player on a real floor of the cube and the server's
 * own beings after them. The same start and the same moves play the same round,
 * so one written down as a line of text can be watched again. Drawing it is the
 * page's.
 */

export { type Film, filmOf } from './model/film';
export { homeOn, HUNTED_FLOORS } from './model/home';
export { IDLE, type Input, TREMBLES, wayOf, type Ways } from './model/input';
export type { Rules } from './model/pack';
export { MOST, readTake, recorder, type Take, written } from './model/record';
export {
  type Moment,
  type Ongoing,
  type Round,
  roundFrom,
  type Start,
  TICK_MS,
  type WithHome,
} from './model/round';
export {
  type Going,
  type Lasting,
  type Revenant,
  type Scene,
  scenesOf,
} from './model/scene';
