import type { WithColumn, WithSpeed } from '@/kernel/shared/typings';

import type { Point, WithAlong } from '@/scene/shared/lib/plane';

import type { Changes, Stretch } from './brain';
import type { Frame } from './frame';
import type { Wire, WithStrands } from './net';
import type { RaceRolls } from './rolls';
import type { Exit, WithWord } from './words';

/** How far along a wire something is, 0 to 1, and how fast it goes, in wires a second. */
export type Moving = WithAlong & WithSpeed;

/** On a wire: which one, and how far off its middle, in strands. */
type Riding = Moving &
  // The one the wire leaves. Columns are counted on from word to word.
  WithColumn & {
    wire: Wire;
    offMiddle: number;
  };

/** White spikes, 1, fill a neuron's ring, and black ones, -1, empty it. */
export type SpikeKind = 1 | -1;

export type Spike = Riding & {
  kind: SpikeKind;
  /** How far it still has to dart ahead of where its neuron fired it. */
  lead: number;
  /** Its share of what its whole train does to the ring. */
  dose: number;
  /** The racer whose wake has caught it. */
  caughtBy: Rider | null;
};

export type Who = 'you' | 'friend';

/** Which racer it is, or is about. */
type WithWho = { who: Who };

export type Rider = Riding &
  WithWho & {
    /** Seconds left of being slowed down by a hit. */
    hurt: number;
    /** Pixels it is drawn off its wire, after being moved to another word. */
    slide: number;
    steeringTo: number;
    /** Seconds spent at the neuron ahead, 0 while riding. */
    waited: number;
    /** The neuron it waits at has let it go. */
    released: boolean;
    /** Seconds left of a jump, of the rest after it, and of a jump asked for too early. */
    leap: number;
    rest: number;
    eager: number;
    /** Where it has just been, in pixels. */
    trail: Array<readonly [number, number]>;
    /** How many decisions it has made by chance. */
    decisions: number;
  };

/** A word the brain may say next, with its place in its column of the track. */
export type Gate = Point & Exit & WithStrands;

/** One crossing of the brain: what it is like on the way, and the words at its end. */
export type Run = {
  stretch: Stretch;
  gates: Gate[];
  /** The one the first racer got to. */
  said: number | null;
};

/** A neuron's ring, on one run. */
export type Ring = {
  fullness: number;
  /** 1 as it fires, fading. */
  flash: number;
  /** How much black has just taken off it, fading. */
  lost: number;
  /** Seconds since it last fired, and how many times it has. */
  silent: number;
  fired: number;
};

/** What has just happened, for the page to tell. */
export type News = WithWho & WithWord & { kind: 'said' | 'late' | 'ended' };

/** What the player asks for. Heights are in pixels of the frame. */
type PlayerSteering = {
  /** The height the pointer is at, or null while the keys steer. */
  aim: number | null;
  /** The wire the keys have picked. */
  picked: Wire | null;
  /** The direction a held key steers in, and whether you hurry (1) or hold back (-1). */
  held: -1 | 0 | 1;
  throttle: -1 | 0 | 1;
};

/** What the brain has been taught in a race. */
export type Taught = {
  /** How many words each racer has said, every one of them a lesson to the brain. */
  lessons: Record<Who, number>;
  /** What all of those have changed on the newest run. */
  changes: Changes;
};

/** What there is to tell of a race outside its picture. */
export type Told = Taught & {
  phase: 'ready' | 'on' | 'paused' | 'over';
  /** What has been said after "There's something inside me". */
  sky: string;
  news: News | null;
};

export type WithTraffic = {
  /** How many times normal traffic. */
  traffic: number;
};

/** One race, which every rule changes in place. */
export type Race = Told &
  WithTraffic & {
    rolled: RaceRolls;
    /** What the player at this screen sees it through. Of the rules only steering reads it: a pointer's height is in its pixels. */
    view: Frame;
    /** Seconds that have passed since the last tick. */
    owed: number;
    /** The runs so far, and which of them is the newest. */
    runs: Run[];
    newest: number;
    /** The wires in and out of the words, and the neurons' rings, by column. */
    wordWires: Map<number, Wire[]>;
    rings: Map<number, Ring[]>;
    you: Rider;
    friend: Rider;
    spikes: Spike[];
    /** The last column with spikes on its wires. */
    filled: number;
    steering: PlayerSteering;
    /** How far you have ridden, in pixels, for the fog to drift by. */
    ridden: number;
  };
