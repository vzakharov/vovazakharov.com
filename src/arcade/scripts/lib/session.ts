import type { Rolls } from '@/arcade/shared/rolls';
import {
  begin,
  type Design,
  gameOf,
  type Happening,
  type KindId,
  standingOf,
  tick,
  TICKS,
  type World,
} from '@/arcade/entities/game';
import { onTape } from '@/arcade/features/sound';

/** Frames of a screen that go by between two ticks. */
const FRAMES = 2;

/** Seconds between a round's end and the next one's beginning. */
const BETWEEN = 3.5;

/** What happened in a play: when, in seconds, and to one of which kind. */
export type Told = { at: number; what: Happening; kind: KindId };

/** One play of a game from the coin on, as it was heard. */
export type Session = {
  samples: Float32Array;
  told: readonly Told[];
  rounds: number;
};

/** Whoever holds the panel: what is held for the next tick. */
export type Holds = (world: World) => number;

/** A machine, and how long a play of it is taped. */
export type SessionOf = {
  design: Design;
  rolls: Rolls;
  seconds: number;
  rate: number;
  seed: number;
};

/** Has `holds` play a game for a while, and tapes what its machine sounds like meanwhile. */
export function sessionOf(
  { design, rolls, seconds, rate, seed }: SessionOf,
  holds: Holds,
): Session {
  const game = gameOf(design);
  const { tape, voice } = onTape({ design, rolls }, rate);
  const told: Told[] = [];
  let world = begin(game, seed);
  let over = 0;
  let rounds = 1;
  for (let n = 0; n < seconds * TICKS; n += 1) {
    const at = n / TICKS;
    tape.wind(at);
    tick(game, world, holds(world), (what, kind) => {
      told.push({ at, what, kind });
      voice.hear(what, kind);
    });
    const standing = standingOf(game, world);
    for (let frame = 0; frame < FRAMES; frame += 1) {
      tape.wind(at + frame / FRAMES / TICKS);
      voice.follow(standing);
    }
    if (standing.status === 'playing') continue;
    over += 1 / TICKS;
    if (over < BETWEEN) continue;
    over = 0;
    rounds += 1;
    const { score, lives, round, status } = standing;
    world =
      status === 'won'
        ? begin(game, seed, round + 1, { score, lives })
        : begin(game, seed + rounds);
  }
  tape.wind(seconds - 0.05);
  voice.stop();
  return { samples: tape.mixed(seconds), told, rounds };
}
