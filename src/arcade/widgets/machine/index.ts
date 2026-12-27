/**
 * The arcade's machines, for standing in a room or on a page: each finds its
 * game, shows itself while nobody plays, calls out to whoever passes, and is
 * played or watched. The cabinet round the glass is drawn by whatever room or
 * page it stands in.
 */

export { type Cast, type Held, holdingOf, type Trouble } from './holding';
export { createMachines, type Machine, type Machines } from './machines';
export {
  type Heard,
  type Play,
  type Playing,
  sessionOf,
  type WithPlay,
} from './play';
export {
  type Keeper,
  KeeperContext,
  type Passing,
  type Turn,
  turnOf,
} from './recording';
export { type Fed, fedTo } from './watching';
