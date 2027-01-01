/**
 * A whole game from the coin to the last life: its acts in turn, written down
 * as a script and played through. The sentence of one act is `grammar`'s, a
 * single round `engine`'s.
 */

export {
  behindDoor,
  type Designed,
  doorsIn,
  doorsOf,
  everyAct,
  gameSaid,
  gameSurelySaid,
  type Trouble,
} from './model/designs';
export {
  type Outcome,
  outcomeOf,
  type Replay,
  type Rerun,
  rerunOf,
} from './model/outcome';
export { PASSING, type WithDoor } from './model/passage';
export {
  type CanEnd,
  type Coin,
  type Lasting,
  playthroughOf,
} from './model/playthrough';
export {
  pressesFed,
  pressesRead,
  pressing,
  type Replayable,
} from './model/presses';
export type { Staged, WithLuck } from './model/run';
export {
  type Act,
  completeScript,
  diceInside,
  diceOfAct,
  readScript,
  type Script,
  spellScript,
} from './model/script';
export { LANGUAGE_VERSION } from './model/version';
