import type { Ranged } from '@/kernel/shared/typings';

import { lerp } from '@/scene/shared/lib/ease';

import type { Creature } from '@/cube/features/creatures';

import { BENT_HAIRS, STRAIGHT_HAIR } from '../../figure';
import {
  COUNTS,
  type Round,
  steppedAt,
  type Stretch,
  stretchAt,
  WEARS,
} from '../../night';
import type { Posture } from './posture';
import { counting, mirrored, offering } from './stand';
import { walkingAt } from './walk';
import { wearing } from './wear';

/** The whole of it, all but its hairs, at second `t` of the night, which `round` has to be of. */
export function postureAt(
  round: Round,
  lines: Creature['lines'],
  t: number,
): Posture {
  const stretch = stretchAt(round, t);
  if (stretch.does === 'walk') return walkingAt(steppedAt(stretch, t), t);
  const into = t - stretch.from;
  if (stretch.does === 'wear') return wearing(stretch.head, lines, into, t);
  const { does, spot } = stretch;
  if (does === 'offer') return offering(spot, into, t);
  if (does === 'count') return counting(spot, into, t);
  return mirrored(spot, into, t);
}

/** A hair left where the whole of it was at second `from`, until it comes after at `to` and `rejoinsIn` so many seconds. */
export type Left = Ranged & {
  hair: string;
  rejoinsIn: number;
  /** The second up to which it goes the way the rest of it went, over the floor, which it dropped to; null for one that stays where it was, and falls. */
  by: number | null;
};

/** How much of the way to where its hairs are counted the straight one has gone with it. */
const LOST_AFTER = 0.5;

/** What of its hairs it leaves behind in a stretch of its night, and for how long, having begun the one before that at second `before`. */
function leftIn({ does, from }: Stretch, before: number): Left[] {
  if (does === 'count') {
    return [
      {
        hair: STRAIGHT_HAIR,
        from: lerp(before, from, LOST_AFTER),
        to: from + COUNTS.rejoins,
        rejoinsIn: 3.2,
        by: from,
      },
    ];
  }
  if (does !== 'wear') return [];
  const { turns, slides, sheds, rejoins } = WEARS;
  const dropped = from + turns.from;
  return [
    {
      hair: STRAIGHT_HAIR,
      from: dropped,
      to: from + rejoins,
      rejoinsIn: 2.6,
      by: dropped,
    },
    ...Object.keys(BENT_HAIRS).map((hair, nth) => ({
      hair,
      from: from + slides.from,
      to: from + sheds.from + nth * sheds.apart,
      rejoinsIn: 0.7,
      by: null,
    })),
  ];
}

/** The same of a whole round. */
export const allLeft = ({ course }: Round): Left[] =>
  course.flatMap((stretch, nth) =>
    leftIn(stretch, course[nth - 1]?.from ?? stretch.from),
  );
