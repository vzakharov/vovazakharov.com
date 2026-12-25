import type { WithRolls } from '@/arcade/shared/rolls';

import type { Voice } from '../config/voices';
import { fill, type Slots } from './fill';

/** Whoever says it: in what English, and by whose dice where there are several ways to. */
export type Speaker = WithRolls & { english: Voice };

type SayParams = {
  patterns: readonly string[];
  slots: Slots;
  /** The most letters there is room for; the shortest way is taken where all are longer. */
  room: number;
  /** What the dice are thrown under, where the same is said of several things. */
  of?: string;
};

export function say(
  { english, rolls }: Speaker,
  { patterns, slots, room, of = '' }: SayParams,
): string {
  const ways = rolls
    .shuffled(`${patterns[0] ?? ''}${of}`, patterns)
    .map((pattern) => fill(pattern, slots, english));
  const way =
    ways.find((one) => one.length <= room) ??
    ways.toSorted((one, other) => one.length - other.length)[0];
  if (way === undefined) throw new Error(`No way to say it of ${of}`);
  return english === 'eager' || english === 'loud'
    ? way.replace(/\.$/, '!')
    : way;
}
