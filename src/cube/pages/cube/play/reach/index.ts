/**
 * What a walk and the page around it tell each other: what a press would do,
 * what the player carries, their death. The walk itself is `walk`'s; what the
 * hand can reach is worked out by `player`.
 */

export { signedBy, signFrom } from './lib/signed-by';
export {
  drawn,
  type PillCopy,
  type PillPrompt,
  pillPromptOf,
} from './ui/pill-prompt';
export { type Reaching, reaching } from './ui/reaching';
export { useInventory } from './ui/use-inventory';
export type {
  Carried,
  Handed,
  Hooks,
  Ordered,
  Scripted,
  Walk,
  Way,
<<<<<<< HEAD
  WithHold,
  WithWalk,
=======
  WithSignIn,
>>>>>>> origin/main
} from './ui/walk-contract';
export { type Dying, walkDeath } from './ui/walk-death';
