/**
 * What becomes of things in a round: how they move and fall, what comes of two
 * meeting, what tiles do by themselves, where more come in, and when the round
 * is won or lost. When in a tick each of these has its turn is `play`'s.
 */

export { hasPlayer, isLost, isWon, measureOf, progressOf } from './model/aims';
export { carry, dropAll } from './model/carrying';
export { die } from './model/effects';
export { gapTo, type Going, goingTo } from './model/going';
export { closeTrail, flood, LOOK, stir } from './model/matter';
export { meet, meetAll } from './model/meeting';
export {
  type Bump,
  goOn,
  keepTrace,
  PULL,
  setOff,
  tracedAt,
} from './model/motion';
export { enterPiece, guidePiece, holdsOf, restingCells } from './model/piece';
export {
  bringIn,
  cellFor,
  happens,
  renew,
  standOnRoad,
  strew,
} from './model/places';
export { rally } from './model/rally';
export { clearRows, eachRun, filledIn, type Run } from './model/rows';
export {
  isNextFor,
  lapOf,
  type Nth,
  rankOf,
  turnOf,
  vie,
  zealOf,
} from './model/vying';
