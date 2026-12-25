import type { KindId } from '../../design';

/** What a kind is called, and what kind of figure the name asks for. */
export type Name = {
  one: string;
  many: string;
  /** What a picture of it is drawn as: a body plan or a stuff, from `FIGURES`. */
  figure: Figure;
};

/** What can be drawn of a thing by its name alone; a picture makes each its own way. */
export const FIGURES = [
  'person',
  'beast',
  'bird',
  'fish',
  'insect',
  'blob',
  'ghost',
  'skull',
  'robot',
  'craft',
  'wheel',
  'ball',
  'gem',
  'star',
  'flame',
  'drop',
  'flower',
  'tree',
  'fruit',
  'bone',
  'key',
  'lamp',
  'bell',
  'eye',
  'heart',
  'hand',
  'book',
  'cup',
  'egg',
  'crown',
  'door',
  'house',
  'tower',
  'pipe',
  'crate',
  'stone',
  'brick',
  'grass',
  'water',
  'sand',
  'web',
  'cloud',
  'letter',
  'mark',
] as const;
export type Figure = (typeof FIGURES)[number];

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
