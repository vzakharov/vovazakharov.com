/**
 * A stay of the disguise's in a room, the climb included: how it is held at any
 * second, how far behind each hair is, and what is heard. Which of it is still
 * on the paper is told in `whole`.
 */

export { type Followed, hairAt, STANDS_UP } from './lib/hairs';
export {
  heardClimbing,
  heardDoing,
  mouthOf,
  nobodyHeard,
  saidIn,
} from './lib/heard';
export { legAlone, type WayOut } from './lib/out-of-stall';
export { followedIn, wayOutIn } from './lib/outing';
