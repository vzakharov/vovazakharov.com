import type { Angled } from '@/kernel/shared/typings';

import { lerp } from '@/scene/shared/lib/ease';

import type { Setting } from '@/cube/entities/world';

import type { Bounds } from '../../place';
import { chosen, type Draws, type Varied, varying } from './draws';
import { freeRuns, longOf, type Midway, midwayOf, type Run } from './runs';

/** A stall's sizes in metres, and how many stand in one bank. */
const STALL = {
  least: 0.86,
  most: 1.02,
  /** The one wide enough to turn a wheelchair in, where there is one. */
  roomy: 1.5,
  fewest: 2,
  many: 5,
} as const;

/** A stretch of wall with looks of its own. */
export type VariedRun = Run & Varied;

/** A stall's door: the middle of the way in, along the wall, and how far in it has swung. */
type StallDoor = Midway & Angled & { hinge: 'left' | 'right' };

export type Stall = VariedRun & { door: StallDoor };

/** A row of stalls along a wall, `deep` metres out from it. */
export type Bank = VariedRun & { deep: number; stalls: readonly Stall[] };

/** Where a bank goes, and the most stalls there is room for. */
type Fit = { stretch: Run; most: number };

/**
 * One of the stretches clear of `taken` for a bank `deep` metres deep: three
 * stalls long where any is, and on the wall with the door only where no other
 * has room.
 */
function fitFor(
  { doors }: Setting,
  { place }: Draws['bank'],
  deep: number,
  taken: readonly Bounds[],
): Fit {
  const fits = freeRuns(deep, taken)
    .map(
      (stretch): Fit => ({
        stretch,
        most: Math.min(STALL.many, Math.floor(longOf(stretch) / STALL.least)),
      }),
    )
    .filter(({ most }) => most >= STALL.fewest);
  const facing = fits.filter(({ stretch }) => !doors[stretch.wall]);
  const pool = facing.length > 0 ? facing : fits;
  const roomiest = Math.max(...pool.map(({ most }) => most));
  const long = pool.filter(({ most }) => most >= Math.min(roomiest, 3));
  // The wall across from the door, from which every stall is seen, twice.
  const across = long.filter(
    ({ stretch }) => doors[(stretch.wall + 2) % 4] === true,
  );
  const fit = chosen([...long, ...across], place);
  if (fit === undefined) throw new Error('No wall for a restroom’s stalls');
  return fit;
}

/** How wide each stall is, from the bank's corner out: the roomy one is the last. */
function widthsIn({ stretch, most }: Fit, { count, roomy }: Draws['bank']) {
  const fewest = Math.min(most, 3);
  const stalls = fewest + Math.floor(count * (most - fewest + 1));
  const spare = longOf(stretch) - stalls * STALL.least;
  const isRoomy = roomy < 0.4 && spare > STALL.roomy - STALL.least + 0.1;
  const plain = stalls - (isRoomy ? 1 : 0);
  const left = longOf(stretch) - (isRoomy ? STALL.roomy : 0);
  return [
    ...Array.from({ length: plain }, () => Math.min(left / plain, STALL.most)),
    ...(isRoomy ? [STALL.roomy] : []),
  ];
}

/** The bank of stalls `draws` stands in `setting`'s room clear of `taken`, one of its doors always standing wide. */
export function bankOf(
  setting: Setting,
  { bank: draw, stall }: Draws,
  taken: readonly Bounds[],
): Bank {
  const deep = lerp(1.45, 1.58, draw.deep);
  const fit = fitFor(setting, draw, deep, taken);
  const { wall, from: start, to: end } = fit.stretch;
  const widths = widthsIn(fit, draw);
  const isLeft = draw.corner < 0.5;
  const hinge = draw.hinge < 0.5 ? 'left' : 'right';
  const wideAt = Math.floor(draw.wide * widths.length);
  let done = 0;
  const stalls = widths.map((wide, i): Stall => {
    const from = isLeft ? start + done : end - done - wide;
    const span = { from, to: from + wide };
    done += wide;
    const { shut, angle, look } = stall.at({ i });
    const swung = shut < 0.35 ? 0 : lerp(0.12, 1.45, angle);
    // Hard by a partition, so that a roomy one's is no wider than any.
    const near = Math.min(wide, STALL.most) / 2;
    return {
      wall,
      ...span,
      vary: varying(look),
      door: {
        midway:
          wide <= STALL.most
            ? midwayOf(span)
            : hinge === 'left'
              ? span.from + near
              : span.to - near,
        angle: i === wideAt ? lerp(1.25, 1.5, angle) : swung,
        hinge,
      },
    };
  });
  return {
    wall,
    from: isLeft ? start : end - done,
    to: isLeft ? start + done : end,
    deep,
    stalls,
    vary: varying(draw.look),
  };
}
