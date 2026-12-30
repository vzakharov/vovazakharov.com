import type { Rendering } from '@/sound/shared/signal';

import type { Positioned, Reverberant } from '../../cues';

/** Told of the pitch, in hertz, above which it is not heard. */
export type Dulled = { dulledAt: number };

/** Where a source is, and how it is heard there. */
type Placing<Strand extends string> = Positioned &
  Reverberant &
  Dulled & { levels: Record<Strand, number> };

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

/** What sounds from one place, which moves. */
export type Movable<Strand extends string> = {
  /** Eases toward `placing`; a frame may call this. */
  place: (placing: Placing<Strand>) => void;
  /** Fades everything on it out and is done with. */
  letGo: LetGo;
};

/**
 * A source that follows a body: the sounds on each of its strands at that
 * strand's level, all of them from one place, which moves. Silent until it is
 * first placed.
 */
export type Follower<Strand extends string> = Movable<Strand> & {
  /** `sound` is whole. */
  play: (strand: Strand, sound: Rendering, begins?: Begins) => LetGo;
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
