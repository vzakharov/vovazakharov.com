import type { WithControl, WithPlan } from '../../../design';

/** What a round is won by. */
export const AIMS = [
  /** Every one of the things lying about ended. */
  'gather',
  /** Every one of the creatures ended. */
  'hunt',
  /** Every tile turned into another. */
  'turn',
  /** Every cell of the floor turned. */
  'paint',
  /** Every creature turned into another. */
  'convert',
  /** One thing at a time, so many times. */
  'fetch',
  /** So many brought to a place. */
  'deliver',
  /** Each to a place of its own hue. */
  'sort',
  /** Every place covered with something pushed. */
  'settle',
  /** Two kinds kept to two halves. */
  'part',
  /** All of them close together. */
  'huddle',
  /** Each shut in. */
  'pen',
  /** Neither too many nor too few, for so long. */
  'balance',
  'trim',
  /** Still there after so long. */
  'outlast',
  /** What is weak still there after so long. */
  'guard',
  /** The weak across, alive. */
  'escort',
  /** So many of them met in the order they light up. */
  'order',
  /** So much of the ground closed off. */
  'enclose',
  /** A way laid from one side to the other. */
  'join',
  /** So many grown at once. */
  'grow',
  /** The fire kept in for so long. */
  'stoke',
  /** So many past a rival, before so many get past the player. */
  'outplay',
] as const;
export type AimGene = (typeof AIMS)[number];

/** What makes something of a thing, and whoever it leaves needing to be moved. */
export const CHANGES = [
  'touch',
  /** By going into it, and winning the game that is in there. */
  'enter',
  /** From above. */
  'stomp',
  /** In a dash. */
  'ram',
  /** From behind. */
  'ambush',
  /** In its own hue. */
  'match',
  'shoot',
  /** Over the edge. */
  'oust',
  /** Something left for it to run into. */
  'mine',
  'ball',
  /** Something that goes about by itself, and alone can do it. */
  'agent',
  /** By one means halfway, and by a touch the rest. */
  'twice',
  /** A rock let fall on it. */
  'boulder',
  /** Two of them into each other. */
  'collide',
  /** Into a hole. */
  'pit',
  /** By fire, which goes from one to the next. */
  'kindle',
  /** With the whole row it is in, once that is full. */
  'row',
] as const;
export type ChangeGene = (typeof CHANGES)[number];

/** What gets a thing where it is wanted. */
export const MOVES = [
  /** It runs from the player. */
  'herd',
  /** It hunts the player. */
  'lure',
  'carry',
  'kick',
  /** It goes as the player goes, or the opposite. */
  'mirror',
  'call',
  'blast',
  /** It goes after what is left for it. */
  'bait',
  'swap',
  /** The whole place is leaned. */
  'tilt',
  /** It is batted back from the bottom, which it must not get past. */
  'serve',
  /** It is batted back from anywhere. */
  'parry',
  'orbit',
  'shove',
  /** It works only once it has been somewhere. */
  'armed',
] as const;
export type MoveGene = (typeof MOVES)[number];

/** What lays a tile where there was none. */
export const LAYS = ['trail', 'lay', 'build', 'drop'] as const;
export type LayGene = (typeof LAYS)[number];

/**
 * How what is wanted comes about, link by link from the aim back to the hand:
 * each takes what is needed and leaves either nothing more to ask, or what
 * has to happen for it to work.
 */
export type LinkGene = ChangeGene | MoveGene | LayGene;

/** What stands against it. */
export const PERILS = [
  'hunters',
  'patrols',
  'drifters',
  'splitters',
  'shooters',
  'statues',
  'stalkers',
  'haunting',
  'marchers',
  'traffic',
  'undoers',
  'thieves',
  /** Somebody after the same things as the player, who must not come to the aim first. */
  'rivals',
  'weeds',
  'wake',
  'tail',
  'closing',
  'rain',
  'starving',
  'traps',
  /** Holes that what the aim is about must not go down. */
  'holes',
] as const;
export type PerilGene = (typeof PERILS)[number];

/** A law of the place that is not everybody's. */
export const TWISTS = [
  'wrap',
  'twist',
  'void',
  'dark',
  'yours',
  'beat',
  'turning',
  'inward',
  'power',
  'brood',
  'gates',
  'warps',
  'dash',
  'hush',
  'blink',
  'flip',
  /** Heavy things about the place, which come down on whoever is below. */
  'bags',
  /** What falls falls to one side. */
  'sideways',
  /** It falls away from the middle, to every edge. */
  'outward',
  /** It falls to wherever the player is. */
  'homing',
  /** Twice as far across as the player sees, and twice as far down. */
  'vast',
  /** Four times as far across. */
  'long',
] as const;
export type TwistGene = (typeof TWISTS)[number];

/** A game in the language: what it is made of, and none of its numbers. */
export type Genome = WithControl &
  WithPlan & {
    aim: AimGene;
    chain: readonly LinkGene[];
    perils: readonly PerilGene[];
    twists: readonly TwistGene[];
  };

export type WithGenome = { genome: Genome };
