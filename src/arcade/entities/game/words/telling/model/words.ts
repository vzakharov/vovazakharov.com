import type { Glass } from '../../glass';
import type { CardLine } from '../../lines';
import type { Name } from '../../speech';

/** Everything a machine says, in capitals, in letters a cheap ROM has. */
export type Words = Glass & {
  /** By kind. */
  names: readonly Name[];
  /** How it is played: from the hand to the aim, then what to fear. */
  card: readonly CardLine[];
};

export type WithWords = { words: Words };
