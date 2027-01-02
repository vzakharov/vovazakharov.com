/**
 * What a walk and the page around it tell each other: what a press would do, to
 * another player's voice too, what the player carries, their death. The walk is
 * `walk`'s; what the hand can reach is worked out by `player`.
 */

export type { Turned, VoiceTold } from './lib/naming';
export { signedBy, signFrom } from './lib/signed-by';
export {
  drawn,
  type PillCopy,
  type PillPrompt,
  pillPromptOf,
} from './ui/pill-prompt';
export { type Reaching, reaching } from './ui/reaching';
export { useInventory } from './ui/use-inventory';
export { voiceLine } from './ui/voice-line';
export type {
  Carried,
  Handed,
  Hooks,
  Ordered,
  Scripted,
  Walk,
  Way,
  WithFree,
  WithHold,
  WithHolding,
  WithSignIn,
  WithWalk,
} from './ui/walk-contract';
export { type Dying, walkDeath } from './ui/walk-death';
