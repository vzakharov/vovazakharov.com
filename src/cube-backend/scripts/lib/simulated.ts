/** What every simulated hunt is run with: when it begins, who walks where, and what is said of it. */
import type { Location } from '@/cube/shared/backend-protocol';
import type { Room } from '@/cube/entities/world';
import { SHOWER_FLOOR, showerIn } from '@/cube/features/happenings';

import { sensed } from '@/cube-backend/features/beings';
import { standsIn } from '@/cube-backend/features/simulated-player';

export const DAY = 86_400_000;
export const BEGINS = Date.UTC(2026, 11, 23);
export const senses = sensed(showerIn, SHOWER_FLOOR);
export const said = (line: string): void => {
  process.stdout.write(`${line}\n`);
};

export const idle = (): void => undefined;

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

/** The middle one of `numbers`, and the greatest in brackets. */
export const middle = (numbers: readonly number[]): string => {
  const sorted = numbers.toSorted((a, b) => a - b);
  const at = sorted[Math.floor(sorted.length / 2)];
  const most = sorted.at(-1);
  return at === undefined || most === undefined
    ? '—'
    : `${at.toFixed(1)} (${most.toFixed(0)})`;
};
