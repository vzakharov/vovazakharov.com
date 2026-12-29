import type { RestroomPace } from '@/cube/entities/world';

import { cryAt } from './cry';

export const SHEET = '3:1:-2/7';

export const HOUR_MS = 3_600_000;
/** A clock that runs true and stood at midnight at the epoch, so that its night falls at 20:00 UTC. */
export const TRUE: RestroomPace = {
  speedup: 1,
  stoodAt: 0,
  isBackwards: false,
};

/** The cries told of in the hour from `oclock`, in turn, asked every 125 ms. */
export function criesFrom(oclock: number) {
  const told = Array.from({ length: HOUR_MS / 125 }, (_, tick) =>
    cryAt(SHEET, TRUE, { epochMs: oclock * HOUR_MS + tick * 125 }),
  ).filter((cry) => cry !== null);
  return [...new Map(told.map((cry) => [cry.sinceEpoch, cry])).values()];
}

/** Every instant, in ms, `everyMs` apart, of the first `count` cries of the night, from a second before each to a second past it. */
export const instantsOf = (count: number, everyMs: number): number[][] =>
  criesFrom(20)
    .slice(0, count)
    .map(({ sinceEpoch, seconds }) =>
      Array.from(
        { length: Math.ceil(((seconds + 2) * 1000) / everyMs) },
        (_, nth) => (sinceEpoch - 1) * 1000 + nth * everyMs,
      ),
    );
