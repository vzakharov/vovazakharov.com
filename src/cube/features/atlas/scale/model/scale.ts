import type { WithWidth } from '@/kernel/shared/typings';

import { scientific } from '@/cube/shared/lib/scientific';

const DAY = 24 * 60 * 60;
const YEAR = 365.25 * DAY;

/** The round times a scale may stand for, by unit, short of a year. */
const ROUND = [
  { unit: 'second', lasts: 1, counts: [1, 2, 5, 10, 15, 30] },
  { unit: 'minute', lasts: 60, counts: [1, 2, 5, 10, 15, 30] },
  { unit: 'hour', lasts: 60 * 60, counts: [1, 2, 3, 6, 12] },
  { unit: 'day', lasts: DAY, counts: [1, 2, 3] },
  { unit: 'week', lasts: 7 * DAY, counts: [1, 2] },
  { unit: 'month', lasts: YEAR / 12, counts: [1, 2, 3, 6] },
] as const;

/** The pixels a scale takes at most: a centimetre and a half. */
const LONGEST = 57;

/** The years from which their count is spelt in scientific form. */
const VAST = 1e6;

const worded = (unit: string): Intl.NumberFormat =>
  new Intl.NumberFormat('en-US', { style: 'unit', unit, unitDisplay: 'long' });

const YEARS = worded('year');

const yearsWorded = (years: number): string =>
  YEARS.formatToParts(years < VAST ? years : 2)
    .map(({ type, value }) =>
      type === 'integer' && years >= VAST ? scientific(years) : value,
    )
    .join('');

/** The most years no more than `years` that read 1, 2 or 5 and noughts. */
function roundYears(years: number): number {
  const power = 10 ** Math.floor(Math.log10(years));
  return ([5, 2, 1].find((digit) => digit * power <= years) ?? 1) * power;
}

/** A map's scale: a length across it, and the time a walk that long takes. */
export type Scale = WithWidth & { walk: string };

/**
 * The scale of a map a pixel of which is walked in `secondsAPixel`: the
 * longest round time that is about a centimetre of it.
 */
export function scaleOf(secondsAPixel: number): Scale {
  const longest = LONGEST * secondsAPixel;
  if (longest >= YEAR) {
    const years = roundYears(longest / YEAR);
    return { width: (years * YEAR) / secondsAPixel, walk: yearsWorded(years) };
  }
  const times = ROUND.flatMap(({ unit, lasts, counts }) =>
    counts.map((count) => ({ unit, count, seconds: count * lasts })),
  );
  const { unit, count, seconds } = times.findLast(
    (time) => time.seconds <= longest,
  ) ?? { unit: 'second', count: 1, seconds: 1 };
  return { width: seconds / secondsAPixel, walk: worded(unit).format(count) };
}
