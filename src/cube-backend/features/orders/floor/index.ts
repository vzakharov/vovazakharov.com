/**
 * The world as an order finds it, and the till every order pays at. What each
 * order checks, and what it does, is its own part's.
 */

export {
  doored,
  type Due,
  type Floor,
  isBy,
  type Orderer,
  type Ready,
  rolled,
  type Rules,
  settingAt,
  type Stirring,
  WIRE_S,
} from './model/floor';
export { bought, charged, levied, taxedBy } from './model/till';
