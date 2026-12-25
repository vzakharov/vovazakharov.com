import type { Rolls } from '@/arcade/shared/rolls';

import type { Voice } from '../config/voices';
import { fill, type Slots } from './fill';

/** Whoever says it: in what English, and by whose dice where there are several ways to. */
export type Speaker = { voice: Voice; rolls: Rolls };

type SayParams = {
  /** All the ways there are to say it. */
  patterns: readonly string[];
  slots: Slots;
  /** The most letters there is room for; the shortest way is taken where all are longer. */
  most: number;
  /** What the dice are thrown under, where the same is said of several things. */
  of?: string;
};

/** Says a thing in one of the ways there are to say it. */
export function say(
  { voice, rolls }: Speaker,
  { patterns, slots, most, of = '' }: SayParams,
): string {
  const ways = rolls
    .shuffled(`${patterns[0] ?? ''}${of}`, patterns)
    .map((pattern) => fill(pattern, slots, voice));
  const way =
    ways.find((one) => one.length <= most) ??
    ways.toSorted((one, other) => one.length - other.length)[0];
  if (way === undefined) throw new Error(`No way to say it of ${of}`);
  return voice === 'eager' || voice === 'loud' ? way.replace(/\.$/, '!') : way;
}
