/** A machine's sound put on a tape: nothing here is heard, and all of it can be measured. */
import type { SampleRated, Timed } from '@/kernel/shared/typings';

import { finished } from '@/arcade/shared/steps';
import {
  begin,
  gameOf,
  moveOf,
  NOVICE,
  planning,
  playOn,
  standingOf,
  TICKS,
} from '@/arcade/entities/game';
import type { Picture } from '@/arcade/features/picture';
import { onTape, type SoundOf } from '@/arcade/features/sound';
import { sessionOf } from '@/arcade/widgets/machine';

/** How long is taped, and at how many samples a second. */
export type Reel = Timed & SampleRated;

const FRAME = 1 / 60;

/** Seconds before a tape's end that whatever is on it is stopped. */
const TAIL = 0.1;

const UNSEEN: Picture = {
  paint: () => {
    // Nobody is looking.
  },
  marquee: () => {
    // Nor from the street.
  },
  cardPages: 1,
  partAt: () => ({ x: 0.5, y: 0.5, filling: 1 }),
  behind: () => [],
};

/** A beginner at the machine from the coin on, and another coin after each last life. */
export function playTaped(
  machine: SoundOf,
  { seconds, sampleRate: rate }: Reel,
): { samples: Float32Array; told: number; coins: number } {
  const { tape, playOn: seated } = onTape(machine, rate);
  const { design } = machine;
  const game = gameOf(design);
  const every = moveOf(design);
  let [told, coins] = [0, 0];

  const begun = () => {
    coins += 1;
    const seed = coins;
    const moves = finished(
      playOn(
        game,
        begin(game, seed),
        planning(game, NOVICE, seed),
        seconds * TICKS,
      ),
    );
    const voice = seated(tape);
    const session = sessionOf({
      // What is taped has one act, and no doors in it.
      acts: [{ game, picture: UNSEEN, inside: null }],
      voiceOf: () => ({
        ...voice,
        hear: (what, kind) => {
          told += 1;
          voice.hear(what, kind);
        },
      }),
      seed,
      says: { won: () => '', again: () => '', lost: () => '' },
    });
    return { moves, session };
  };

  let { moves, session } = begun();
  for (let at = 0; at < seconds - TAIL; at += FRAME) {
    tape.wind(at);
    if (session.isOver()) {
      session.hush();
      ({ moves, session } = begun());
    }
    const played = moves;
    session.run(
      FRAME,
      (tick) => played[Math.floor(tick / every) % played.length] ?? 0,
    );
  }
  session.hush();
  return { samples: tape.mixed(seconds), told, coins };
}

/** The tune by itself, from the coin on: a game in which nothing ever happens. */
export function tuneTaped(
  machine: SoundOf,
  { seconds, sampleRate: rate }: Reel,
): Float32Array {
  const { tape, playOn: seated } = onTape(machine, rate);
  const voice = seated(tape);
  const game = gameOf(machine.design);
  const standing = standingOf(game, begin(game, 1));
  for (let at = 0; at < seconds - TAIL; at += FRAME) {
    tape.wind(at);
    voice.follow(standing);
  }
  voice.stop();
  return tape.mixed(seconds);
}

/** A machine's calls to whoever passes, a second apart rather than as far as they are in a room. */
export function callsTaped(
  machine: SoundOf,
  { seconds, sampleRate: rate }: Reel,
): Float32Array {
  const { tape, called } = onTape(machine, rate);
  for (let [nth, from] = [0, 0.2]; from < seconds; nth += 1) {
    let gone = 0;
    for (const { samples, startsAt: at, endsAt: until } of called(nth)) {
      const end = Math.min(until, at + samples.length / rate);
      tape.over(samples, from + at).cut(from + end);
      gone = Math.max(gone, end);
    }
    from += gone + 1;
  }
  return tape.mixed(seconds);
}
