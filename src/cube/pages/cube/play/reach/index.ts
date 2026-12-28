/**
 * What a walk and the page around it tell each other: what the hand has in
 * reach and a press does there, what the player carries, their death, and what
 * a script has shown. The walk itself is `walk`'s; what the hand can reach is
 * worked out by `player`; the words for it are drawn by `prompts`.
 */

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
} from './ui/walk-contract';
export { type Dying, walkDeath } from './ui/walk-death';
