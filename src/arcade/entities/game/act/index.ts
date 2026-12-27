/**
 * A whole game from the coin to the last life: its acts in turn and the games
 * behind its doors, written down as a script, played through, and played over
 * again to the bit from its seed and what was pressed. The sentence of one act
 * is `grammar`'s, and a single round is `engine`'s.
 */

export {
  behindDoor,
  type Designed,
  designsOf,
  doorsIn,
  doorsOf,
  everyAct,
} from './model/designs';
export { type Outcome, outcomeOf, type Replay } from './model/outcome';
export { PASSING, type WithDoor } from './model/passage';
export {
  type CanEnd,
  type Coin,
  type Lasting,
  playthroughOf,
} from './model/playthrough';
export { pressesRead, pressing, type Replayable } from './model/presses';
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
