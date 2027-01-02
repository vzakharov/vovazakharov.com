import type { Placed } from '@/scene/shared/lib/plane';

import type { Spot } from '../../grid';
import { crossedBy } from './points';
import { TRACK_BY } from './standing';
import type { Ended, Track } from './tracks';

/** A place on a line: where, and which way the line goes there, its length 1. */
export type Crossing = Placed<Spot> & { way: Spot };

/** A stretch of a line from one of its points to the next, short enough to be taken for straight. */
export type Span = Ended & {
  from: Crossing;
  to: Crossing;
  /** How much of the way over from either track to the other there is where it begins, and where it ends, from 0 to 1; null but where trains cross over. */
  crossed: readonly [number, number] | null;
};

/** The middle of a stretch: where it counts as being, whatever rooms it goes through. */
export const middleOfSpan = ({ from, to }: Span): Spot => [
  (from.at[0] + to.at[0]) / 2,
  (from.at[1] + to.at[1]) / 2,
];

/** What of the tracks there is by a square of rooms. */
export type Tracked = { spans: readonly Span[] };

/** The stretches `track` has anything laid along. */
export function spansOf(track: Track): Span[] {
  const { points, ways, by, ends, alongs, stands } = track;
  const crossedAt = (nth: number): readonly number[] =>
    stands.map((stand) =>
      stand === null ? 0 : crossedBy(Math.abs((alongs[nth] ?? 0) - stand)),
    );
  const crossedIn = (nth: number): Span['crossed'] => {
    const [from, to] = [crossedAt(nth), crossedAt(nth + 1)];
    for (const end of stands.keys()) {
      const share = [from[end] ?? 0, to[end] ?? 0] as const;
      if (Math.min(...share) < 1 && Math.max(...share) > 0) return share;
    }
    return null;
  };
  const isLaid = (nth: number): boolean =>
    (by[nth] ?? TRACK_BY.nothing) !== TRACK_BY.nothing;
  return points.flatMap((at, nth): Span[] => {
    const [next, way, wayNext] = [points[nth + 1], ways[nth], ways[nth + 1]];
    if (next === undefined || way === undefined || wayNext === undefined)
      return [];
    if (!isLaid(nth) || !isLaid(nth + 1)) return [];
    const isLast = nth + 2 === points.length;
    return [
      {
        from: { at, way },
        to: { at: next, way: wayNext },
        ends: [
          nth === 0 ? ends[0] : !isLaid(nth - 1),
          isLast ? ends[1] : !isLaid(nth + 2),
        ],
        crossed: crossedIn(nth),
      },
    ];
  });
}
