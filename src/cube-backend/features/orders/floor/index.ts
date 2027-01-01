/**
 * The world as an order finds it, and the till every order pays at. What each
 * order checks, and what it does, is its own part's.
 */

export {
  type About,
  type Answered,
  doored,
  type Due,
  type Floor,
  isBy,
  type Orderer,
  paceIn,
  type Placing,
  type Push,
  type Ready,
  type Redeemable,
  rolled,
  type Rules,
  settingAt,
  type Somebody,
  type Stirring,
  type Tax,
  WIRE_S,
  type WithPast,
} from './model/floor';
export { bought, charged, levied, taxedBy } from './model/till';
