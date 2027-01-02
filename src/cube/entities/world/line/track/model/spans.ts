import type { Placed } from '@/scene/shared/lib/plane';

import type { Spot } from '../../grid';
import { type Ended, type Track, TRACK_BY } from './tracks';

/** A place on a line: where, and which way the line goes there, its length 1. */
export type Crossing = Placed<Spot> & { way: Spot };

/** A stretch of a line from one of its points to the next, short enough to be taken for straight. */
export type Span = Ended & { from: Crossing; to: Crossing };

/** The middle of a stretch: where it counts as being, whatever rooms it goes through. */
export const middleOfSpan = ({ from, to }: Span): Spot => [
  (from.at[0] + to.at[0]) / 2,
  (from.at[1] + to.at[1]) / 2,
];

/** What of the tracks there is by a square of rooms. */
export type Tracked = { spans: readonly Span[] };

/** The stretches `track` has anything laid along. */
export function spansOf({ points, ways, by, ends }: Track): Span[] {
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
      },
    ];
  });
}
