/**
 * The critic, who plays a game before anybody else does, finds what is wrong
 * with it and sets how hard it is. Which game a machine gets is `slot`'s.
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
