import type { Rolls } from '@/arcade/shared/rolls';
import type { Design } from '@/arcade/entities/game';

import { type Rig, rigOf } from '../../rig';
import { finished, once, type Stepped } from '../../steps';
import { conduct, type Voice } from './conduct';
import type { Deck } from './deck';
import { type Calls, callsOf } from './figures';
import { type Put, type Tape, tapeOf } from './tape';

/** What a machine's sound is made from: its game, its dice, and the name it says where it can speak. */
export type SoundOf = { design: Design; rolls: Rolls; name?: string };

/** A machine's sound at one rate, to be put on any deck; nothing is made until it is asked to sound. */
export type Made = {
  rigged: () => Stepped<Rig>;
  calls: Calls;
  playOn: (deck: Deck) => Voice;
};

function madeOf({ design, rolls, name }: SoundOf, rate: number): Made {
  const rigged = once(rigOf(design, rolls, rate));
  const isBeaten = design.laws.time === 'beat';
  return {
    rigged,
    calls: callsOf(rigged, design, name, rolls.under('calls')),
    playOn: (deck) => conduct(finished(rigged()), deck, isBeaten),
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

/** That sound for whoever measures it: `tape` is wound on by hand, with `voice` on it. */
type Taped = Made & {
  rig: Rig;
  tape: Tape;
  voice: Voice;
  /** What the machine's `nth` call puts on a tape. */
  called: (nth: number) => readonly Put[];
};

export function onTape(of: SoundOf, rate: number): Taped {
  const made = madeOf(of, rate);
  const tape = tapeOf(rate);
  return {
    ...made,
    rig: finished(made.rigged()),
    tape,
    voice: made.playOn(tape),
    called: (nth) => finished(made.calls.figure(nth)),
  };
}
