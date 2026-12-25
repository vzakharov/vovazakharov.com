import type { Quad, Room, ThingAt, Vec3 } from '@/cube/entities/world';

import type { foundOf } from '../../../body';
import type { Axes } from '../../../hand';
import { RAISED_ELBOW } from '../../hold';

/** Where the hands are with a find, as `foundOf` has them. */
export type Looked = ReturnType<typeof foundOf>;

/** The way a palm faces whose fingers run `along`. */
export type Palm = (along: Vec3) => Vec3;

/** Where a hand takes hold of one kind of find, and where it has it from there on. */
export type Raised = {
  /** Where the hand takes hold of it where it lies, coming from `shoulder`. */
  takenBy: (lying: ThingAt, shoulder: Vec3) => Vec3;
  /** Where that hand has it before the eyes, as they have it. */
  raisedTo: Vec3;
  /** The way the palm faces as it takes it, and once it is up. */
  palms: readonly [taking: Palm, raised: Palm];
  /** Where it is in a hand of `axes` that pinches it at `at`. */
  inPinch: (at: Vec3, axes: Axes) => ThingAt;
  /** Whether its two ends are alike, so that either may lead on its way up. */
  isAlike: boolean;
};

/** How far shut a hand is on what it has hold of. */
type Gripping = { grip: number };

/** How the left hand helps the right: what it has hold of, and the elbow it comes from, as the eye has that. */
type Help = Gripping & {
  to: (shown: ThingAt, looked: Looked) => Vec3;
  palm: Palm;
  elbow: Vec3;
};

/** How a hand takes one kind of find, holds it and lets it be seen. */
export type Hold = Raised &
  Gripping & {
    quads: (shown: ThingAt, looked: Looked, room: Room) => Quad[];
    help: Help | null;
  };

/** Where a thing goes that is pocketed, as the eye has it. */
export const POCKET: Vec3 = [0.045, 0.045, -0.12];

/** `at`, a place as the eye has it, on the other side of it. */
export const mirrored = ([ahead, aside, over]: Vec3): Vec3 => [
  ahead,
  -aside,
  over,
];

/** The left hand's elbow as it comes up mirroring the right. */
export const LEFT_ELBOW: Vec3 = mirrored(RAISED_ELBOW);
