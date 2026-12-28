/**
 * The whole meadow as the game holds it, what each action and each tick does to
 * it, and a visit opened from its seed on a screen of any size, with no scene
 * running. How a meadow is kept past a reload is `record`'s.
 */

export {
  type Action,
  firstMeadow,
  isEmpty,
  type KeptMeadow,
  type Meadow,
  PICKERS_SHUT,
  reduce,
  type Tended,
  type Unkept,
} from './model/game';
export {
  capsSpan,
  type Meadowed,
  type Opened,
  opened,
  standingIn,
} from './ui/visit-play';
