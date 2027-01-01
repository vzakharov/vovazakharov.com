import type { Stamped, WithText } from '@/kernel/shared/typings';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import {
  type Line,
  type Lips,
  lipsOf,
  type Voiced,
} from '@/sound/shared/speech';

import { spoken } from '@/cube/features/voice';

import type { Worn } from '../../heads';
import { type Occasion, OCCASIONS, SAID_ON } from '../config/script';
import { AS_WORN, ITS_VOICE } from '../config/voices';

/** What its breath is grown from. */
const SEED = 11;

/** A text, and what it is on as it says that, if anything. */
type Worded = WithText & { as: Worn | null };

/** Something it says `at` a second of the night. */
export type Saying = Worded & Stamped;

type Spoken = Voiced & { line: Line; lips: Lips };

const known = new Map<string, Spoken>();

/** How a text sounds from it on such a head, or on none, and the mouth that goes with that. */
export function spokenBy({ text, as }: Worded): Spoken {
  const key = `${as ?? ''}/${text}`;
  const found = known.get(key);
  if (found !== undefined) return found;
  const line = spoken(text);
  const worn = as === null ? {} : AS_WORN[as];
  const voice = { ...ITS_VOICE, ...worn, seed: SEED };
  const made = { line, voice, lips: lipsOf(line, voice) };
  known.set(key, made);
  return made;
}

/** How far open its mouth is at `t`, saying whatever of `sayings` it is saying then. */
export function mouthAt(sayings: readonly Saying[], t: number): number {
  const now = sayings.findLast(({ at }) => at <= t);
  return now === undefined ? 0 : spokenBy(now).lips.openAt(t - now.at);
}

const starts = rollWith(
  roll.over(
    roll.key({ night: roll.int }),
    roll.over(roll.key(OCCASIONS), roll.uniform(0, 1)),
  ),
  (path) => pathHash('0')(`cube/creatures/nobody-in-it/script/${path}`),
);

/** What it says on the `nth` such occasion of `night`. */
export function lineOn(on: Occasion, night: number, nth: number): string {
  const lines = SAID_ON[on];
  const first = Math.floor(starts.at({ night }).at(on) * lines.length);
  const line = lines[(first + nth) % lines.length];
  if (line === undefined) throw new Error(`Nothing to say on ${on}`);
  return line;
}
