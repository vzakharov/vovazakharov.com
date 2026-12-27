/**
 * The critic, who plays a game before anybody else does and finds fault with
 * one that wins itself, cannot be won or is over too soon. It also sets how
 * hard a game is, as near as it can to a beginner's winning every other round.
 * Which game a machine gets is `slot`'s.
 */

export {
  type Fault,
  FAULTS,
  judge,
  NOVICES,
  SHORTEST,
  type Verdict,
  verdictOn,
} from './model/judge';
export { moveOf, NOVICE, planning, playOn } from './model/planner';
export { tune } from './model/tune';
