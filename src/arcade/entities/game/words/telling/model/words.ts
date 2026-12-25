import type { KindId } from '../../../design';
import type { Name } from '../../speech';

/** One line of a machine's instructions: the kinds drawn beside it, and what it says. */
export type CardLine = { kinds: readonly KindId[]; says: string };

/** Everything a machine says, in capitals, in letters a cheap ROM has. */
export type Words = {
  title: string;
  /** Who made the machine, and the year its glass says. */
  maker: string;
  year: number;
  /** What the player is told it is all about, in a line or two. */
  story: readonly string[];
  /** By kind. */
  names: readonly Name[];
  /** How it is played: the aim first, then how it comes about, then what to fear, then the panel. */
  card: readonly CardLine[];
  /** What it says when a round is won, and when the game is lost. */
  won: string;
  lost: string;
};
