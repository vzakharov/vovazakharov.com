import { z } from 'zod';

import type { AtEpoch } from '@/cube/shared/lib/clock';
import {
  DAY_HOURS,
  NIGHT,
  type RestroomPace,
  restroomTime,
} from '@/cube/entities/world';

/** One creature as the page shows it: how its restroom's clock runs, its drawing's picture beside the page, and the address that puts one before it. */
const wakingSchema = z.object({
  name: z.string(),
  whatItIs: z.string(),
  restroom: z.string(),
  pace: z.object({
    speedup: z.number(),
    stoodAt: z.number(),
    isBackwards: z.boolean(),
  }) satisfies z.ZodType<RestroomPace>,
  picture: z.string(),
  link: z.url(),
});

export type Waking = z.infer<typeof wakingSchema>;

/** What the page is built with: how many hours of its clock before nightfall a drawing `stirs`, the host its links lead to, and the creatures. */
export const shownSchema = z.object({
  stirs: z.number(),
  host: z.string(),
  wakings: z.array(wakingSchema),
});

export type Shown = z.infer<typeof shownSchema>;

/** A night of a creature's, in milliseconds since the epoch: when its drawing stirs, when it is out, and when it is back on the paper. */
export type Night = { stirsAt: number; outAt: number; backAt: number };

const HOUR_MS = 3_600_000;

/**
 * The next `count` nights by a clock that runs at `pace`, from the one going on
 * at `epochMs` or stirring by then, each drawing stirring `stirs` hours of that
 * clock before.
 */
export function nightsFrom(
  pace: RestroomPace,
  stirs: number,
  { epochMs }: AtEpoch,
  count: number,
): Night[] {
  const { untilNight, throughNight } = restroomTime(pace, { epochMs });
  const lasts = (hours: number): number => (hours / pace.speedup) * HOUR_MS;
  const first = epochMs + lasts(untilNight - (throughNight ?? 0) * NIGHT.hours);
  return Array.from({ length: count }, (_, nth) => {
    const outAt = first + lasts(nth * DAY_HOURS);
    return {
      stirsAt: outAt - lasts(stirs),
      outAt,
      backAt: outAt + lasts(NIGHT.hours),
    };
  });
}
