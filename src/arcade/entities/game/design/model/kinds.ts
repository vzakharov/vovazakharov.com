import type { Counted, WithSpeed } from '@/kernel/shared/typings';

/** How many ticks a second a game runs at. */
export const TICKS = 30;

/** A kind's place in `Design.kinds`. */
export type KindId = number;

/** What a thing is one of. */
export type WithKind = { kind: KindId };

/** What a thing is about. */
export type OfKind = { of: KindId };

/** The player's own kind. In a cell, where no body can be, the same 0 is nothing. */
export const YOU: KindId = 0;
export const NOTHING: KindId = 0;

/** What a kind is to the player, which its picture, name and sound are chosen by. */
export const ROLES = [
  'you',
  /** What the aim is about. */
  'quarry',
  /** What a quarry becomes. */
  'changed',
  /** What brings the aim about where the player cannot. */
  'tool',
  /** What means harm. */
  'foe',
  /** What must be kept alive. */
  'ward',
  /** Where something has to be. */
  'place',
  /** What the arena is built of. */
  'ground',
  /** What harms without meaning to. */
  'hazard',
  'shot',
  /** What is left behind by something passing. */
  'trail',
  /** What fills the meter. */
  'supply',
] as const;
export type GameRole = (typeof ROLES)[number];

/** Where a kind stands when a round begins, or comes in when one is replaced. */
export type Place =
  | 'scattered'
  /** Scattered, but not near the player. */
  | 'far'
  | 'near'
  | 'centre'
  | 'edges'
  | 'corners'
  | 'top'
  | 'bottom'
  /** In ranks across the upper half. */
  | 'ranks'
  | 'clump'
  /** One to a row, going along it. */
  | 'lanes'
  /** The whole of the bottom row. */
  | 'floor'
  /** In the row at the other end from the player, top or bottom. */
  | 'across'
  /** On every free cell of a sparse lattice. */
  | 'lattice'
  /** On every free cell. */
  | 'everywhere'
  /** In the lowest rows, or whatever is of one height there, none of them full. */
  | 'heap'
  /**
   * On the player's side of a board that is played across, and on the other:
   * all along its ground, or, a body, standing there.
   */
  | 'ours'
  | 'theirs'
  /** High over the player, let fall for them to meet. */
  | 'toss'
  /** All of a square in the middle, `count` cells from its middle to its edge. */
  | 'core'
  /** Along the way round of a loop, as far from each other as they are many. */
  | 'along'
  /** Where the way round begins, and in ranks behind it. */
  | 'start';

export type WithPlace = { place: Place };

/** How many of a kind there are, and what becomes of their number. */
export type Stock = Counted &
  WithPlace & {
    /** How many more each round begins with. */
    more: number;
    /** Ticks from one's vanishing until another comes in; 0 where none does. */
    again: number;
  };

/** What every kind has, a body or a tile. */
export type Being = {
  role: GameRole;
  stock: Stock;
  /** What it sends out of itself, and every how many ticks. */
  emits?: { kind: KindId; every: number; aimed: boolean };
};

/** How a body goes about when nobody steers it. */
export type Drive =
  | { do: 'still' }
  /** Keeps its velocity, and is turned back by what is solid. */
  | { do: 'drift' }
  | { do: 'wander' }
  /** Straight on until something is in the way, then another way. */
  | { do: 'patrol' }
  | { do: 'chase'; whom: KindId }
  /** Runs from `whom` within so many cells of it, and dawdles beyond. */
  | { do: 'flee'; whom: KindId; within: number }
  /** Goes where the tile `tile` lies next to it, and wanders where it does not. */
  | { do: 'follow'; tile: KindId }
  /** Goes as the player's stick says, or the opposite. */
  | { do: 'mimic'; sign: 1 | -1 }
  /** Goes about `whom` in a circle. */
  | { do: 'circle'; whom: KindId; reach: number }
  /** All of the kind as one: across, and down a row at the edge. */
  | { do: 'march' }
  /** Straight along its row, or straight down. */
  | { do: 'stream'; way: 'across' | 'down' }
  /** Chases the player while unseen: not in the half the player faces. */
  | { do: 'stalk' }
  /** Chases the player in the ticks the player moves, and in no other. */
  | { do: 'statue' }
  /** Goes where the player went, `delay` ticks ago. */
  | { do: 'echo'; delay: number }
  /**
   * Goes for `after` as the player does, by the ways that are open, and counts
   * what it gets as its own.
   */
  | { do: 'vie'; after: KindId }
  /** Keeps to its own side and is where `whom` will come to it, out by up to `errs` times its reach. */
  | { do: 'rally'; whom: KindId; errs: number };

/** Where one of a pack comes at its prey from. */
export const SIDES = [
  /** Straight for them. */
  'at',
  /** From where they are going. */
  'ahead',
  /** From where they were. */
  'behind',
  /** From the side of them it is on already. */
  'flank',
  /** From the other side of them than the first of the pack. */
  'across',
  /** From a corner of the board, each from the next. */
  'corner',
] as const;
export type Side = (typeof SIDES)[number];

/** How those of a kind go about getting what they are after, between them. */
export type Pack = {
  /** The side each in turn comes from, begun again where they are more. */
  sides: readonly Side[];
  /** How many cells off those sides are. */
  standoff: number;
  /** How near its prey one forgets its side and goes straight for it. */
  pounce: number;
  /** The ticks they take their sides for, and those they then all go straight for their prey; null where they keep to their sides. */
  waves: { gather: number; rush: number } | null;
};

/** How a thing goes about, and how fast. */
export type Driven = WithSpeed & { drive: Drive };

/**
 * A body's way over the board: from cell to cell, or anywhere. A body between
 * two cells is on its way to the second and turns only once there.
 */
export type BoardGait = 'cells' | 'free';

export type Body = Being &
  Driven & {
    form: 'body';
    gait: BoardGait;
    /** Half its width. */
    halfWidth: number;
    /** Whether the place's pull acts on it. */
    heavy: boolean;
    /**
     * How much of the pull a heavy one feels, where that is not all of it; one
     * that is batted goes off at its own speed.
     */
    heft?: number;
    /** Whether solid tiles stop it. */
    ghostly: boolean;
    /** Ticks it lasts; 0 for ever. */
    fuse: number;
    /** Whether each is of one of two hues, which a rule may ask about. */
    hued: boolean;
    /** Whether hitting a solid ends it, as a shot, rather than turning it back. */
    brittle: boolean;
    /** How those who are after somebody share the ways to them; where nothing says, each goes straight. */
    pack?: Pack;
  };

/** What a tile does by itself. */
export type Tile = Being & {
  form: 'tile';
  solid: boolean;
  /** Falls while the cell below is free. */
  falls: boolean;
  /** The ticks what falls hangs on for, once there is nothing below it, where it does not go at once. */
  hangs?: number;
  /** Moves on a cell when a body walks against it, where that cell is free. */
  shoved: boolean;
  /** Gives way to the player walking into it. */
  dug: boolean;
  /** Each, every so many ticks, takes a neighbouring cell of `over`, at `chance`. */
  spreads?: { every: number; chance: number; over: KindId };
  /** Turns into `into` after so many ticks. */
  fades?: { after: number; into: KindId };
  /** Solid and not by turns, each lasting so many ticks. */
  blinks?: number;
};

export type Kind = Body | Tile;
