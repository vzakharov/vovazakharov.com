import type { Rolls } from '@/arcade/shared/rolls';
import type { Design } from '@/arcade/entities/game';

import { type Rig, rigOf } from '../../rig';
import { conduct, type Voice } from './conduct';
import type { Deck } from './deck';
import { type Calls, callsOf } from './figures';
import { type Tape, tapeOf } from './tape';

/** What a machine's sound is made from: its game, its dice, and the name it says where it can speak. */
export type SoundOf = { design: Design; rolls: Rolls; name?: string };

/** A machine's sound at one rate, ready to be put on any deck. */
export type Made = { rig: Rig; calls: Calls; playOn: (deck: Deck) => Voice };

function madeOf({ design, rolls, name }: SoundOf, rate: number): Made {
  const rig = rigOf(design, rolls, rate);
  const isBeaten = design.laws.time === 'beat';
  return {
    rig,
    calls: callsOf(rig, design, name, rolls.under('calls')),
    playOn: (deck) => conduct(rig, deck, isBeaten),
  };
}

/** Makes a machine's sound when it is first asked for at a rate, and once. */
export function makingOf(of: SoundOf): (rate: number) => Made {
  const all = new Map<number, Made>();
  return (rate) => {
    const made = all.get(rate) ?? madeOf(of, rate);
    all.set(rate, made);
    return made;
  };
}

/** A machine's sound put on a tape, for whoever measures it: `tape` is wound on by hand. */
export function onTape(
  of: SoundOf,
  rate: number,
): Made & { tape: Tape; voice: Voice } {
  const made = madeOf(of, rate);
  const tape = tapeOf(rate);
  return { ...made, tape, voice: made.playOn(tape) };
}
