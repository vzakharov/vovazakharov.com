import type { Rolls } from '@/arcade/shared/rolls';
import type { Design } from '@/arcade/entities/game';

import { type Rig, rigOf } from '../../rig';
import type { Score } from '../../score';
import { finished, once, type Stepped } from '../../steps';
import { awaited, type Voice } from './conduct';
import type { Deck } from './deck';
import { type Calls, callsOf, type Making } from './figures';
import { type Put, type Tape, tapeOf } from './tape';

/** Makes what takes long of a machine's sound out of its page's way: each yields until it has come. */
export type Composer = {
  score: (rate: number) => Stepped<Score>;
  /** The machine's `nth` call. */
  call: (nth: number, rate: number) => Making;
};

/** What a machine's sound is made from: its game, its dice, the name it says where it can speak, and who composes it if not whoever asks. */
export type SoundOf = {
  design: Design;
  rolls: Rolls;
  name?: string;
  by?: Composer;
};

/** A machine's sound at one rate, to be put on any deck; nothing is made until it is asked to sound. */
export type Made = {
  rigged: () => Stepped<Rig>;
  calls: Calls;
  playOn: (deck: Deck) => Voice;
};

function madeOf({ design, rolls, name, by }: SoundOf, rate: number): Made {
  const rigged = once(rigOf(design, rolls, rate, by?.score(rate)));
  const calls = callsOf(rigged, design, name, rolls.under('calls'));
  return {
    rigged,
    calls: by ? { ...calls, figure: (nth) => by.call(nth, rate) } : calls,
    playOn: (deck) => awaited(rigged(), deck, design),
  };
}

/** A machine's sound at whatever rate it is asked for, one for each. */
export function makingOf(of: SoundOf): (rate: number) => Made {
  const all = new Map<number, Made>();
  return (rate) => {
    const made = all.get(rate) ?? madeOf(of, rate);
    all.set(rate, made);
    return made;
  };
}

/** What a `Composer` hands over, all made at once. */
export type Composed = {
  score: (rate: number) => Score;
  call: (nth: number, rate: number) => readonly Put[];
};

/** A machine's sound for whoever composes it out of its page's way. */
export function composedOf(of: SoundOf): Composed {
  const madeAt = makingOf(of);
  return {
    score: (rate) => finished(madeAt(rate).rigged()).score,
    call: (nth, rate) => finished(madeAt(rate).calls.figure(nth)),
  };
}

/** That sound for whoever measures it, all made, and a tape to play it on. */
type Taped = Made & {
  rig: Rig;
  tape: Tape;
  /** What the machine's `nth` call puts on a tape. */
  called: (nth: number) => readonly Put[];
};

export function onTape(of: SoundOf, rate: number): Taped {
  const made = madeOf(of, rate);
  return {
    ...made,
    rig: finished(made.rigged()),
    tape: tapeOf(rate),
    called: (nth) => finished(made.calls.figure(nth)),
  };
}
