/** What a kind of train is once a line's dice have fitted it out. */
import type { Rgb, TrainDice } from './dice';
import type { Plate } from './plates';

/**
 * A carriage's lamps, as its surfaces are lit by them: one every `pitch`, the
 * first half of that from its middle, `high` up and, in two rows, `off` its
 * middle each way, as far ahead as `upTo` where it has a cab there.
 */
export type LampRow = readonly [
  pitch: number,
  high: number,
  off: number,
  upTo: number,
];

/** Its windows, as light falls out through them: half of them, the other half being the same. */
export type Lights = {
  spans: readonly [readonly [number, number], readonly [number, number]];
  /** From what height to what height they are. */
  band: readonly [sill: number, head: number];
};

/** Where its headlamps are, up and to the right of its nose, and the light they throw. */
export type Beams = {
  at: ReadonlyArray<readonly [up: number, right: number]>;
  shade: Rgb;
};

/** How a kind of train is fitted out for a line: how its halves are built, and what shines. */
export type Fitted = {
  /** Half a carriage, `hasCab` at its end or not. */
  half: (hasCab: boolean) => Plate[];
  lampRow: LampRow;
  /** The light of those, as linear light. */
  lampGlow: Rgb;
  lights: Lights;
  headlamps: Beams;
};

/** How a kind of train is fitted out by a line's dice. */
export type Fitting = (dice: TrainDice, doorWide: number) => Fitted;
