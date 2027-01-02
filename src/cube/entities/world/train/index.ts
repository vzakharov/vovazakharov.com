/**
 * The metro's trains: what kind a line has, where its carriages are, and what
 * they run into. Where a train is along its line is `line`'s; how it is drawn,
 * ridden and heard is for those above.
 */

export {
  type CarriageAt,
  carriagesAt,
  COACH,
  fromCarriage,
  fromMiddle,
  inCarriage,
  railsAt,
} from './model/carriage';
export {
  TRAIN_KINDS,
  type TrainKind,
  TRAINS,
  type WithDoors,
} from './model/kinds';
export {
  CIRCLE_NAME,
  type Lines,
  lookOf,
  type Service,
  servicing,
  sidingDice,
  type TrainLook,
} from './model/service';
export { type InTheWay, type Strike, strikeBy } from './model/struck';
