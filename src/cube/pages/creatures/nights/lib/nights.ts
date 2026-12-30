import { type AtEpoch, HOUR_MS } from '@/cube/shared/lib/clock';
import {
  DAY_HOURS,
  NIGHT,
  type RestroomPace,
  restroomTime,
  STIRS_BEFORE,
} from '@/cube/entities/world';

/** A night of a creature's, in milliseconds since the epoch: when its drawing stirs, when it is out, and when it is back on the paper. */
export type Night = { stirsAt: number; outAt: number; backAt: number };

/** The next `count` nights by a clock that runs at `pace`, from the one going on at `epochMs` or stirring by then. */
export function nightsFrom(
  pace: RestroomPace,
  { epochMs }: AtEpoch,
  count: number,
): Night[] {
  const { untilNight, throughNight } = restroomTime(pace, { epochMs });
  const lasts = (hours: number): number => (hours / pace.speedup) * HOUR_MS;
  const first = epochMs + lasts(untilNight - (throughNight ?? 0) * NIGHT.hours);
  return Array.from({ length: count }, (_, nth) => {
    const outAt = first + lasts(nth * DAY_HOURS);
    return {
      stirsAt: outAt - lasts(STIRS_BEFORE),
      outAt,
      backAt: outAt + lasts(NIGHT.hours),
    };
  });
}

/** What a creature is at `now`, on a `night` going on or ahead. */
export function stateOf({ stirsAt, outAt }: Night, now: number) {
  if (now >= outAt) return 'out';
  return now >= stirsAt ? 'stirring' : 'asleep';
}
