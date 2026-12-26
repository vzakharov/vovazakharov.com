/**
 * What a game is, said whole: the kinds of thing in it, what happens when two
 * of them meet, what is wanted, and how the player is in it. The engine plays
 * any design; nothing else about a game is known anywhere.
 *
 * Lengths are in cells, speeds in cells a second, times in ticks.
 */

import type { Seeded } from '@/kernel/shared/typings';

import type { Span } from '@/arcade/shared/glass';
import type { WithRolls } from '@/arcade/shared/rolls';

import type { Kind, KindId, OfKind } from './kinds';

/** Which of the two that met an effect is done to. */
export type Which = 'a' | 'b';

export type Effect =
  /** Ends it; the player loses a life. */
  | { do: 'end'; to: Which }
  | { do: 'turn'; to: Which; into: KindId }
  /** Puts `count` of `kind` in where the two met, or far off. */
  | { do: 'bring'; kind: KindId; count: number; at: 'here' | 'far' }
  | { do: 'score'; points: number }
  /** Costs the player a life, wherever they are. */
  | { do: 'cost' }
  /** Makes the player's tail a cell longer. */
  | { do: 'grow' }
  /** Counts one towards an aim that tallies. */
  | { do: 'tally' }
  | { do: 'meter'; by: number }
  /** Sends it away from the other. */
  | { do: 'fling'; to: Which }
  /** Turns it back the way a ball is, by where it was hit. */
  | { do: 'bounce'; to: Which }
  | { do: 'warp'; to: Which }
  /** `a` takes `b` along, up to `most` at once, until `b` is dropped or ends. */
  | { do: 'take'; most: number }
  /** For so many ticks what chases flees, and what the player died of dies of the player. */
  | { do: 'scare'; ticks: number }
  /** Turns the place's pull over. */
  | { do: 'flip' }
  /** Holds it where it is for so many ticks. */
  | { do: 'stun'; to: Which; ticks: number }
  /** Takes the player into a game of its own, and stands still until they are out of it. */
  | { do: 'enter' };

/** On what terms a meeting counts, beyond the two having met. */
export type Terms =
  | 'any'
  /** `a` came down on `b`. */
  | 'above'
  /** `a` is the player, in a dash. */
  | 'dashing'
  /** `b` faces away from `a`. */
  | 'behind'
  | 'same-hue'
  | 'other-hue'
  /** `a` is a tile, and it and its like have filled the row `b` is in from wall to wall. */
  | 'row';

export type WithTerms = { terms: Terms };

/** Which strand of the game a rule belongs to: what the machine explains first. */
export type Why = 'aim' | 'means' | 'peril' | 'twist' | 'physics';

export type WithWhy = { why: Why };

type Pair = { a: KindId; b: KindId };

/** What comes of two kinds together, and why the game has it. */
type Law = Pair & WithWhy;

/** What happens when a body of kind `a` meets a body or a tile of kind `b`, or as `terms` has it. */
export type Rule = Law & WithTerms & { does: readonly Effect[] };

/** What becomes of two tiles lying next to each other. */
export type Reaction = Law & {
  into: readonly [KindId, KindId];
  /** How likely it is each time it is looked at, a few times a second. */
  likelihood: number;
};

/** What ends a round well. Each is as far along as `progressOf` says. */
export type Aim =
  /** None of the kind is left. */
  | { want: 'none'; of: KindId }
  /** So many of the kind stand at once. */
  | { want: 'many'; of: KindId; count: number }
  | { want: 'tally'; count: number }
  /** So many ticks have gone by. */
  | { want: 'last'; ticks: number }
  /** The kind's number has stayed from `least` to `most` for so many ticks, all told. */
  | { want: 'band'; of: KindId; least: number; most: number; ticks: number }
  /** The tile lies on such a share of the cells that were free. */
  | { want: 'cover'; of: KindId; share: number }
  /** Every `left` is in the left half and every `right` in the right. */
  | { want: 'apart'; left: KindId; right: KindId }
  /** All of the kind are within so many cells of their middle. */
  | { want: 'together'; of: KindId; within: number }
  /** A path over `by` leads from every `from` to a `to`. */
  | { want: 'joined'; from: KindId; to: KindId; by: KindId }
  /** Each of the kind is shut in: it can reach no more than so many cells. */
  | { want: 'penned'; of: KindId; cells: number }
  /**
   * The kind's bodies met in the order they light up in, `count` in all: more
   * than there are where they are met round after round.
   */
  | { want: 'order'; of: KindId; count: number };

/** What ends a round badly, besides the player's own end. */
export type Loss =
  | { when: 'fewer'; of: KindId; than: number }
  | { when: 'more'; of: KindId; than: number }
  /** The meter ran out. */
  | { when: 'empty' }
  /** One of the kind, who vies for the player's aim, has come to it first. */
  | { when: 'beaten'; by: KindId }
  | { when: 'late'; ticks: number };

/** What the stick is to the player. */
export const CONTROLS = [
  /** From cell to cell while held. */
  'walk',
  /** From cell to cell, never stopping. */
  'glide',
  /** Any way, at once. */
  'float',
  /** Any way, slowly gathered and slowly lost. */
  'skid',
  /** Turns, and thrusts the way it points. */
  'ship',
  /** Turns as it goes, and goes on the way it points: forward, or back. */
  'car',
  /** Along the ground, and up from it. */
  'run',
  /** Beats upward against the pull. */
  'flap',
  /** To and fro along the bottom. */
  'rail',
  /** Along all four edges. */
  'rim',
  /** Round a peg, a body of the ground; the button lets go, and catches the nearest. */
  'swing',
  /** In one place, turning. */
  'turret',
  /** Nowhere, having no body: the stick leans the place, and all that is heavy slides. */
  'tilt',
  /** Over everything, touching nothing it is not told to. */
  'hand',
  /** Piece after piece from the top, across and round until each comes to rest. */
  'drop',
] as const;
export type Control = (typeof CONTROLS)[number];

export type WithControl = { control: Control };

/** The cells of a piece, by column and row. */
export type Shape = ReadonlyArray<readonly [number, number]>;

/** What a player who drops is: which shapes they come as, and the tile each comes to rest as. */
export type Falling = OfKind & { shapes: readonly Shape[] };

/** What the button does. `lull` is the ticks between two, `spends` what the meter pays. */
export type Deed = { lull: number; spends: number } & (
  | { do: 'shoot'; kind: KindId; most: number }
  /** Leaves a body, or a tile, where the player is. */
  | { do: 'lay'; kind: KindId; most: number }
  | { do: 'dash' }
  /** Out here and in, so many cells on. */
  | { do: 'blink'; reach: number }
  /** Drives off all bodies but the player's within reach. */
  | { do: 'blast'; reach: number }
  /** Draws `kind` in, from within reach. */
  | { do: 'call'; kind: KindId; reach: number }
  | { do: 'flip' }
  /** Trades places with the nearest `kind`. */
  | { do: 'swap'; kind: KindId }
  | { do: 'hue' }
  /** Holds every other body where it is, while the button is down. */
  | { do: 'hush' }
  /** Turns the tile ahead: `kind` into nothing, or nothing into `kind`. */
  | { do: 'build'; kind: KindId }
  /** Lets go of all that is taken along. */
  | { do: 'drop' }
);

/** What a thing leaving the board meets. */
export type Edges =
  | 'wall'
  /** In again at the far side. */
  | 'wrap'
  /** In again at the far side, upside down. */
  | 'twist'
  /** Round from left to right, shut above and below. */
  | 'tube'
  /** Nothing: it is gone, and the player with it. */
  | 'void';

/** When time goes. */
type Time =
  | 'flows'
  /** While the player moves or acts, and slower than slow otherwise. */
  | 'yours'
  /** In beats: everything that goes from cell to cell goes at once. */
  | 'beat';

/** Which way is down: whatever is loose goes there. */
export type Pull =
  /** Down, but for bodies, which nothing pulls at. */
  | 'none'
  | 'down'
  | 'left'
  | 'right'
  /** To the middle of the board, and away from it. */
  | 'centre'
  | 'out'
  /** To the player, wherever they are. */
  | 'player';

export type Laws = {
  edges: Edges;
  pull: Pull;
  /** Ticks between the pull's quarter turns, or its turning over where it goes to a point; 0 for never. */
  turnsEvery: number;
  time: Time;
  /** How far the player sees; 0 for all of it. */
  litWithin: number;
  /** The tile the player leaves behind, `NOTHING` for none. */
  trail: KindId;
  /** How long a tail follows the player, in cells, to begin with; 0 for none. Biting it is an end. */
  tailLength: number;
  /** Ticks between the board's losing a ring of cells to its wall; 0 for never. */
  closesEvery: number;
  /** What ground that a trail closes off fills with, `NOTHING` where it does not. */
  fills: KindId;
};

/** What the arena is laid out as, before anything is stood in it. */
export const PLANS = [
  'open',
  'pillars',
  'maze',
  'rooms',
  'caves',
  /** Ledges to stand on, for a place with a pull. */
  'ledges',
  'blocks',
  'rings',
  /** Banks of rows between a near and a far shore. */
  'lanes',
  /** Filled with ground to dig. */
  'solid',
  /** Two halves with a gap between. */
  'halves',
  /** A road that comes round to where it began. */
  'loop',
] as const;
export type Plan = (typeof PLANS)[number];

export type WithPlan = { plan: Plan };

export type Board = Span &
  WithPlan & {
    /** What its walls are of, `NOTHING` where it has none. */
    wall: KindId;
  };

type Meter = {
  /** What it starts at and holds at most. */
  full: number;
  /** What it loses each second. */
  drains: number;
};

/**
 * What a planner should bring together or keep apart to be getting somewhere:
 * the game's own causal chain, link by link. A `bond` below zero is a danger.
 */
export type Lead = Pair & { bond: number };

export type WithLives = { lives: number };

/** Whether a round ended as it was meant to. */
export type Decided = { isWon: boolean };

/** How hard a game is made, 1 being as its dice have it. */
export type WithHeat = { heat: number };

/** What a game has one of, whatever kinds of thing are in it. */
export type Setting = WithLives &
  WithControl & {
    board: Board;
    laws: Laws;
    aim: Aim;
    /** Null where the machine has no button. */
    deed: Deed | null;
    /** Null where nothing runs low. */
    meter: Meter | null;
  };

/**
 * A game said whole. Its `seed` is a number of its own: its boards are laid by
 * it, the same in every play, and the critic's luck is thrown from it.
 */
export type Design = Setting &
  Seeded & {
    kinds: readonly Kind[];
    rules: readonly Rule[];
    reactions: readonly Reaction[];
    losses: readonly Loss[];
    /** How much faster everything but the player is each round, as a share. */
    quickens: number;
    leads: readonly Lead[];
    /** Only where the control is `drop`. */
    falling?: Falling;
  };

export type WithDesign = { design: Design };

/** A design, and the dice that say whatever it leaves open. */
export type RolledDesign = WithDesign & WithRolls;
