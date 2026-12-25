/** A machine's sound put on a tape: nothing here is heard, and all of it can be measured. */
import { blankGlass } from '@/arcade/shared/glass';
import type { Rolls } from '@/arcade/shared/rolls';
import {
  begin,
  type Design,
  gameOf,
  moveOf,
  NOVICE,
  planning,
  playOn,
  standingOf,
  TICKS,
} from '@/arcade/entities/game';
import type { Picture } from '@/arcade/features/picture';
import { onTape } from '@/arcade/features/sound';
import { sessionOf } from '@/arcade/widgets/machine';

export type Machine = { design: Design; rolls: Rolls; name?: string };

/** How long is taped, and at how many samples a second. */
export type Reel = { seconds: number; sampleRate: number };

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
};

/** A beginner at the machine from the coin on, and another coin after each last life. */
export function playTaped(
  machine: Machine,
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
    const moves = playOn(
      game,
      begin(game, seed),
      planning(game, NOVICE, seed),
      seconds * TICKS,
    );
    const voice = seated(tape);
    const session = sessionOf({
      game,
      picture: UNSEEN,
      voice: {
        ...voice,
        hear: (what, kind) => {
          told += 1;
          voice.hear(what, kind);
        },
      },
      seed,
      says: { won: '', lost: '' },
    });
    return { moves, session };
  };

  const glass = blankGlass();
  let { moves, session } = begun();
  for (let at = 0; at < seconds - TAIL; at += FRAME) {
    tape.wind(at);
    if (session.isOver()) {
      session.dispose();
      ({ moves, session } = begun());
    }
    const played = moves;
    session.frame(
      FRAME,
      (tick) => played[Math.floor(tick / every) % played.length] ?? 0,
      glass,
    );
  }
  session.dispose();
  return { samples: tape.mixed(seconds), told, coins };
}

/** The tune by itself, from the coin on: a game in which nothing ever happens. */
export function tuneTaped(
  machine: Machine,
  { seconds, sampleRate: rate }: Reel,
): Float32Array {
  const { tape, voice } = onTape(machine, rate);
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
  machine: Machine,
  { seconds, sampleRate: rate }: Reel,
): Float32Array {
  const { tape, calls } = onTape(machine, rate);
  for (let [nth, from] = [0, 0.2]; from < seconds; nth += 1) {
    const making = calls.figure(nth);
    let step = making.next();
    while (step.done !== true) step = making.next();
    let gone = 0;
    for (const { samples, startsAt: at, endsAt: until } of step.value) {
      const end = Math.min(until, at + samples.length / rate);
      tape.over(samples, from + at).cut(from + end);
      gone = Math.max(gone, end);
    }
    from += gone + 1;
  }
  return tape.mixed(seconds);
}
