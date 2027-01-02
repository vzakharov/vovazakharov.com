import type { Ending } from '@/kernel/shared/typings';

import { type AtEpoch, HOUR_MS } from '@/cube/shared/lib/clock';

import {
  DAY_HOURS,
  NIGHT,
  type RestroomPace,
  restroomTime,
  STIRS_BEFORE,
} from './restroom-time';

/** From when on there is something to come and see: a drawing that stirs. */
type Stirring = { stirsAt: number };

/** A night of a creature's, in milliseconds since the epoch: when its drawing stirs, when it is out, and when it is back on the paper. */
export type Night = Stirring & { outAt: number; backAt: number };

/** The part of a night that somebody is still sent to see the creature in, in milliseconds since the epoch. */
export type Showing = Stirring & Ending;

/** How long before a creature is back on the paper nobody is sent to see it any more, in milliseconds. */
const TOO_LATE_MS = 5 * 60_000;

/** How many milliseconds `hours` by a clock that runs at `pace` take. */
const lasting = ({ speedup }: RestroomPace, hours: number): number =>
  (hours / speedup) * HOUR_MS;

/** The night going on at `epochMs` by a clock that runs at `pace`, or else the next. */
export function nightAt(pace: RestroomPace, { epochMs }: AtEpoch): Night {
  const { untilNight, throughNight } = restroomTime(pace, { epochMs });
  const falls = untilNight - (throughNight ?? 0) * NIGHT.hours;
  const outAt = epochMs + lasting(pace, falls);
  return {
    stirsAt: outAt - lasting(pace, STIRS_BEFORE),
    outAt,
    backAt: outAt + lasting(pace, NIGHT.hours),
  };
}

/** `count` nights in a row, the first the one `nightAt` `epochMs`. */
export function nightsFrom(
  pace: RestroomPace,
  { epochMs }: AtEpoch,
  count: number,
): Night[] {
  const { stirsAt, outAt, backAt } = nightAt(pace, { epochMs });
  return Array.from({ length: count }, (_, nth) => {
    const later = lasting(pace, nth * DAY_HOURS);
    return {
      stirsAt: stirsAt + later,
      outAt: outAt + later,
      backAt: backAt + later,
    };
  });
}

/** The showing going on at `epochMs` by a clock that runs at `pace`, or else the next. */
export function showingAt(pace: RestroomPace, { epochMs }: AtEpoch): Showing {
  const { stirsAt, backAt } = nightAt(pace, { epochMs: epochMs + TOO_LATE_MS });
  return { stirsAt, endsAt: backAt - TOO_LATE_MS };
}

/** What a creature is at `now`, on a `night` going on or ahead. */
export function wakingAt({ stirsAt, outAt }: Night, now: number) {
  if (now >= outAt) return 'out';
  return now >= stirsAt ? 'stirring' : 'asleep';
}
