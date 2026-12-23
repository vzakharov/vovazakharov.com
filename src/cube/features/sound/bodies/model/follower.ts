import type { Rendering } from '@/cube/shared/lib/rendering';

import type { Positioned } from './reach';

/** Where a source is, and how it is heard there. */
export type Placing<Strand extends string> = Positioned & {
  /** The pitch, in hertz, above which it is not heard. */
  cutoff: number;
  /** The share of it sent through the room's reverb, 0 to 1. */
  reverb: number;
  levels: Record<Strand, number>;
};

/** When a sound on a source begins. */
export type Begins = {
  /** Seconds from now. */
  after?: number;
  /** Seconds of it that went by before the ear came. */
  into?: number;
  loop?: boolean;
};

/** Lets a sound go over `tail` seconds. */
export type LetGo = (tail: number) => void;

/**
 * A source that follows a body: the sounds on each of its strands at that
 * strand's level, all of them from one place, which moves. Silent until it is
 * first placed.
 */
export type Follower<Strand extends string> = {
  /** Eases toward `placing`; a frame may call this. */
  place: (placing: Placing<Strand>) => void;
  /** `sound` is whole. */
  play: (strand: Strand, sound: Rendering, begins?: Begins) => LetGo;
  /** Fades everything on it out and is done with. */
  letGo: LetGo;
};

/** What a body's sounds are played into. */
export type Following = {
  /** Null while nothing can be heard: before the first press on the page. */
  follow: <Strand extends string>(
    strands: readonly Strand[],
  ) => Follower<Strand> | null;
  /** The share of the room's own tone left sounding, 0 to 1; a frame may call this. */
  hush: (left: number) => void;
};
