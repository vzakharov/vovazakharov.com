/** What a leg's track is by, and where at its ends a train stands. */
import { clamp } from '@/scene/shared/lib/ease';

import { isInTown } from '../../grid';
import type { Leg } from '../../network';

/** In rooms along a track. */
const STATION = {
  /** Half a platform's length. */
  half: 7,
  /** How far short of another line one that ends at it stops: the hall between them. */
  short: 12,
} as const;

/** The longest a train is, in rooms: where a track ends, a train's middle stands no nearer than half of it. */
export const LONGEST_TRAIN = 11;

/** What a point of a track is by. */
export const TRACK_BY = { nothing: 0, tunnel: 1, platform: 2 } as const;

/** Which of two things a point is by goes first: nothing at all, then a platform. */
const rankOf = (by: number): number => (by === TRACK_BY.nothing ? 3 : by);

/** What a point of a track is by, and the end of its leg that makes it so. */
type Stood = { standsBy: number; ofJoin: number };

/** What a leg's track is by, so many rooms along it, all of it being `long`. */
export function standingBy(
  { town, line, nthCorner: nth }: Leg,
  long: number,
): (along: number) => Stood {
  const ends = [nth, nth + 1].map((one) => {
    const corner = line.corners[one] ?? 0;
    const isEnd =
      isInTown(corner) && (one === 0 || one === line.corners.length - 1);
    const isShared = (town.at.get(corner)?.length ?? 0) > 1;
    const short = isEnd && isShared ? STATION.short : 0;
    const platform = short + (isEnd ? 2 : 1) * STATION.half;
    return { short, platform: line.stops.has(one) ? platform : 0 };
  });
  const byEnd = (end: number, away: number): number => {
    const { short, platform } = ends[end] ?? { short: 0, platform: 0 };
    if (away < short) return TRACK_BY.nothing;
    return away < platform ? TRACK_BY.platform : TRACK_BY.tunnel;
  };
  return (along) => {
    const [first, last] = [byEnd(0, along), byEnd(1, long - along)];
    const ranked = rankOf(last) - rankOf(first);
    const isOfLast = ranked === 0 ? 2 * along >= long : ranked > 0;
    return isOfLast
      ? { standsBy: last, ofJoin: 1 }
      : { standsBy: first, ofJoin: 0 };
  };
}

/** How far along a leg's track, whose points are `alongs`, the middle of the platform at one of its ends is, or as near to that as a whole train can stand. */
export function platformMiddle(
  alongs: readonly number[],
  stood: readonly Stood[],
  end: 0 | 1,
): number {
  const there = alongs.filter((_, nth) => {
    const one = stood[nth];
    return one?.standsBy === TRACK_BY.platform && one.ofJoin === end;
  });
  const [first, last] = [there[0], there.at(-1)];
  if (first === undefined || last === undefined) {
    throw new Error('No platform where a line ends');
  }
  const half = LONGEST_TRAIN / 2;
  return clamp((first + last) / 2, half, (alongs.at(-1) ?? 0) - half);
}
