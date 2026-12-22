import { pathHash, roll, type Rolled, rollWith } from '@/dice/shared/roll';

/**
 * Everything left to chance in a race, each draw addressed by what it is for:
 * the column, the neuron, how many times it has fired. So everyone who knows a
 * race's number works out the same spikes, in whatever order they ask, and
 * none of them has to be sent.
 */

const SHARE = roll.uniform(0, 1);

/** The spikes a neuron sends down one wire at once. */
const TRAIN = roll.struct({
  /** Its speed off the usual one, as a share of a racer's. */
  speed: roll.uniform(-0.06, 0.06),
  /** How far its last spike darts ahead of the neuron. */
  start: roll.uniform(0.16, 0.36),
  spikes: roll.over(
    roll.key({ nth: roll.int }),
    roll.struct({
      /** To the next one, as a share of the wire. */
      gap: roll.uniform(0.1, 0.2),
      strand: SHARE,
    }),
  ),
});

const RACE = roll.struct({
  /** Which neurons turn black, and the order they are asked in. */
  kinds: roll.over(
    roll.key({ column: roll.int, neuron: roll.int }),
    roll.struct({ turn: SHARE, chance: SHARE }),
  ),
  /** How full a ring already is when a racer first comes near. */
  rings: roll.over(
    roll.key({ column: roll.int, neuron: roll.int }),
    roll.uniform(0, 0.95),
  ),
  /** The trains already on a wire when a racer first comes near. */
  crowds: roll.over(
    roll.key({ column: roll.int, source: roll.int, target: roll.int }),
    roll.struct({
      trains: SHARE,
      along: roll.over(roll.key({ nth: roll.int }), SHARE),
      train: roll.over(roll.key({ nth: roll.int }), TRAIN),
    }),
  ),
  /** The train a neuron sends down a wire each time it fires. */
  trains: roll.over(
    roll.key({
      column: roll.int,
      source: roll.int,
      target: roll.int,
      firing: roll.int,
    }),
    TRAIN,
  ),
  /** What a racer nobody steers makes up its mind by, one draw a decision. */
  whims: roll.over(roll.key({ decision: roll.int }), SHARE),
});

const NET = roll.struct({
  /** How far a neuron stands off its place in the grid. */
  neurons: roll.over(
    roll.key({ layer: roll.int, neuron: roll.int }),
    roll.struct({
      x: roll.uniform(-0.15, 0.15),
      y: roll.uniform(-0.045, 0.045),
    }),
  ),
  /** Whether a road goes up, straight on or down after each layer. */
  roads: roll.over(
    roll.key(['main', 'side']),
    roll.over(roll.key({ layer: roll.int }), roll.pick(3)),
  ),
  wires: roll.over(
    roll.key({ layer: roll.int, neuron: roll.int }),
    roll.struct({
      near: roll.over(roll.key({ target: roll.int }), SHARE),
      thick: SHARE,
      far: SHARE,
    }),
  ),
});

export type RaceRolls = Rolled<typeof RACE>;
export type TrainRolls = Rolled<typeof TRAIN>;
export type NetRolls = Rolled<typeof NET>;

/** The number the brain is drawn from. Every race is run through the same one. */
export const BRAIN = '23';

/** What chance decides in the race numbered `race`, a decimal number of any length. */
export const raceRolls = (race: string): RaceRolls =>
  rollWith(RACE, pathHash(race));

export const netRolls = (brain: string): NetRolls =>
  rollWith(NET, pathHash(brain));
