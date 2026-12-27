/**
 * One play at a machine, seen and heard, from the coin until it is over:
 * somebody's own, or the expert's moves shown again. A play somebody else is at
 * is `watching`'s, and what the machine asks about the score `recording`'s.
 */

export { expertsHands } from './model/experts-hands';
export type {
  Handled,
  Heard,
  Play,
  Playing,
  Running,
  WithPlay,
} from './model/play';
export { playedBy, playedByExpert, seatAt, voiceIn } from './model/plays';
export { type Painting, type Session, sessionOf } from './model/session';
