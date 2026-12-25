/** What every simulated hunt is run with: when it begins, by which seeds, who walks where, and what is told of it. */
import type { Seeded } from '@/kernel/shared/typings';

import type { Location } from '@/cube/shared/backend-protocol';
import type { Room } from '@/cube/entities/world';
import { SHOWER_FLOOR, showerIn } from '@/cube/features/happenings';

import { sensed } from '@/cube-backend/features/beings';
import { standsIn } from '@/cube-backend/features/simulated-player';

export const DAY = 86_400_000;
export const BEGINS = Date.UTC(2026, 11, 23);
export const senses = sensed(showerIn, SHOWER_FLOOR);

export const idle = (): void => undefined;

/** How often a hunt is run on each floor, and which seeds it is run by. */
export type Repeated = Seeded & { each: number };

/** What came of a hunt on `floor` each time it was `ran`, by a seed no other floor has. */
export const repeated = <Ran>(
  { each, seed }: Repeated,
  floor: number,
  ran: (seed: number) => Ran,
): Ran[] =>
  Array.from({ length: each }, (_, at) => ran((seed + at) * 7919 + floor));

/** Where one who walks from the middle of `from` to that of `to`, a room next to it, is at `share` of the way. */
export function between(from: Room, to: Room, share: number): Location {
  const isOver = share >= 0.5;
  const along = isOver ? share - 1 : share;
  return {
    ...standsIn(isOver ? to : from),
    u: 0.5 + along * Number(to.x - from.x),
    v: 0.5 + along * Number(to.y - from.y),
  };
}

/** What came of a hunt: when it stood by its quarry and killed them, in milliseconds since the epoch, and the milliseconds of its slowest look. */
export type Hunted = {
  stoodBy: number | null;
  killed: number | null;
  slowest: number;
};

/** Has the beings do something, and answers as they do; `hunted` keeps how long the slowest took. */
export const timing =
  (hunted: Hunted) =>
  <Answer>(act: () => Answer): Answer => {
    const from = performance.now();
    const answer = act();
    hunted.slowest = Math.max(hunted.slowest, performance.now() - from);
    return answer;
  };

/** The middle one of `numbers`, and the greatest in brackets. */
export const middle = (numbers: readonly number[]): string => {
  const sorted = numbers.toSorted((a, b) => a - b);
  const at = sorted[Math.floor(sorted.length / 2)];
  const most = sorted.at(-1);
  return at === undefined || most === undefined
    ? '—'
    : `${at.toFixed(1)} (${most.toFixed(0)})`;
};
