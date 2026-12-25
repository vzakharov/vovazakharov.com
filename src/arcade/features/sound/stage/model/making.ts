import type { Rolls } from '@/arcade/shared/rolls';
import type { Design } from '@/arcade/entities/game';

import { conduct, type Voice } from './conduct';
import { type Calls, callsOf } from './figures';
import { type Rig, rigOf } from './rig';
import { type Tape, tapeOf } from './tape';

/** What a machine's sound is made from: its game, its dice, and the name it says where it can speak. */
export type SoundOf = { design: Design; rolls: Rolls; name?: string };

/** A machine's sound, ready to be put on any deck. */
export type Made = { rig: Rig; calls: Calls; isBeaten: boolean };

/** Makes a machine's sound when it is first asked for, and once. */
export function makingOf({ design, rolls, name }: SoundOf): () => Made {
  let made: Made | null = null;
  return () => {
    if (made !== null) return made;
    const rig = rigOf({ design, rolls });
    made = {
      rig,
      calls: callsOf(rig, design, name, rolls.under('calls')),
      isBeaten: design.laws.time === 'beat',
    };
    return made;
  };
}

/** A machine's sound put on a tape, for whoever measures it: `tape` is wound on by hand. */
export function onTape(
  of: SoundOf,
  rate: number,
): Made & { tape: Tape; voice: Voice } {
  const made = makingOf(of)();
  const tape = tapeOf(rate);
  return { ...made, tape, voice: conduct(made.rig, tape, made.isBeaten) };
}
