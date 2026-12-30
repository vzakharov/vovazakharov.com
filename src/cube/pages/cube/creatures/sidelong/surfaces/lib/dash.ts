import type { Ranged, Timed } from '@/kernel/shared/typings';

import { clamp, clamp01, lerp, ramp, smooth } from '@/scene/shared/lib/ease';

import { ALL_DOWN, MARKING, stepped, type Stepping } from './gait';
import { type End, isSill, type Track } from './track';

/** How far a step takes it, in room sides, and how fast it goes when it goes, in those a second. */
const STRIDE = 0.07;
const DASHES = 0.42;

/** Seconds it takes to be off, and to stop dead. */
const STARTS = 0.12;

/** The least and the most seconds it freezes for at a time, and less than which left over is no time to. */
const FROZEN = { least: 0.35, most: 1.1 } as const;

/** Going from one end of a way to the other in the time there is: in dashes, and frozen where it stands between them. */
export type Dash = {
  at: (t: number) => ReturnType<typeof stepped> & {
    /** How much of its going shows, 0 where it stands to do something else. */
    going: number;
    /** How still it is, 1 while it stands frozen in the midst of its way. */
    stillness: number;
  };
  /** When it is on its feet and going, in seconds since it set off. */
  spurts: readonly Ranged[];
};

/** How far through a stretch it is, `share` of its time gone, where it gathers way over the first `gathers` of that and loses it over the last `loses`. */
function eased(share: number, gathers: number, loses: number): number {
  const fastest = 1 / (1 - (gathers + loses) / 2);
  if (share < gathers) return (fastest * share ** 2) / (2 * gathers);
  if (share > 1 - loses) {
    return 1 - (fastest * (1 - share) ** 2) / (2 * loses);
  }
  return fastest * (share - gathers / 2);
}

/** Seconds a way takes one in no hurry, of whom each freeze is a `chance`. */
export const wantsFor = ({ footage }: Track, chance: number): number => {
  const goes = (footage + 2 * MARKING * STRIDE) / DASHES;
  return goes * lerp(1.15, 1.6, chance) + 0.3;
};

/** What a way is from and to. */
export type Ended = { ends: readonly [End, End] };

/** It takes so many `seconds`. */
type DashParams = Timed &
  Ended & {
    /** Rolls of `[0, 1)`. */
    chance: (nth: number) => number;
    /** How far a step takes it where it does not run, in room sides. */
    striding?: number;
  };

export function dashOver(
  track: Track,
  { ends: [from, to], seconds: lasts, chance, striding = STRIDE }: DashParams,
): Dash {
  const { footage } = track;
  const isThrough = isSill(from) && isSill(to);
  const strides = Math.max(1, Math.round(footage / striding));
  const stride = isThrough ? footage / strides : striding;
  // Over a sill a step begins, on either side of it.
  const step: Stepping = {
    stepLong: stride,
    stepsFrom: !isSill(from) && isSill(to) ? footage : 0,
  };
  const starts = isSill(from) ? 0 : -MARKING * stride;
  const stops = footage + (isSill(to) ? 0 : MARKING * stride);
  const long = stops - starts;

  const spare = lasts - long / DASHES;
  const slots = Math.floor((2 * long) / stride) - 4;
  const freezes =
    spare < FROZEN.least || striding !== STRIDE || slots < 1
      ? 0
      : clamp(
          Math.round(spare / lerp(FROZEN.least, FROZEN.most, chance(0))),
          1,
          Math.max(1, Math.floor(slots / 3)),
        );
  /** Where it freezes, on a half of a step each, never two on one. */
  const stands = Array.from({ length: freezes }, (_, nth) => {
    const half = Math.round(
      ((starts - step.stepsFrom) / stride) * 2 +
        2 +
        (slots * (nth + 0.15 + 0.7 * chance(10 + nth))) / freezes,
    );
    return (half / 2 + ALL_DOWN) * stride + step.stepsFrom;
  });
  const weights = stands.map((_, nth) => 0.4 + chance(100 + nth));
  const weight = weights.reduce((sum, one) => sum + one, 0);
  const resting = freezes === 0 ? 0 : spare;

  const marks = [starts, ...stands, stops];
  let now = 0;
  const legs = marks.slice(1).map((end, nth) => {
    const begin = marks[nth] ?? starts;
    const takes = ((lasts - resting) * (end - begin)) / long;
    const [leavesAt, comesAt] = [now, now + takes];
    now = comesAt + ((weights[nth] ?? 0) / Math.max(weight, 1e-6)) * resting;
    return { begin, end, leavesAt, comesAt, setsOffAt: now };
  });
  const isLast = (nth: number) => nth === legs.length - 1;

  return {
    spurts: legs.map(({ leavesAt, comesAt }) => ({
      from: leavesAt,
      to: comesAt,
    })),
    at: (t) => {
      const nth = Math.max(
        0,
        legs.findLastIndex(({ leavesAt }) => t >= leavesAt),
      );
      const leg = legs[nth];
      if (leg === undefined) throw new Error('A dash of no legs');
      const { begin, end, leavesAt, comesAt, setsOffAt } = leg;
      const takes = Math.max(comesAt - leavesAt, 1e-6);
      const edge = Math.min(0.5, STARTS / takes);
      const share = eased(
        clamp01((t - leavesAt) / takes),
        nth === 0 && isSill(from) ? 0 : edge,
        isLast(nth) && isSill(to) ? 0 : edge,
      );
      const gone = lerp(begin, end, share);
      return {
        ...stepped(track, gone, step),
        going: Math.min(
          isSill(from) ? 1 : clamp01((gone - starts) / stride),
          isSill(to) ? 1 : clamp01((stops - gone) / stride),
        ),
        stillness: isLast(nth)
          ? 0
          : Math.min(
              smooth(ramp(t, comesAt - STARTS, comesAt)),
              smooth(ramp(t, setsOffAt, setsOffAt - STARTS)),
            ),
      };
    },
  };
}
