import { lerp, smoothstep } from '@/scene/shared/lib/ease';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import type { AtEpoch } from '@/cube/shared/lib/clock';
import { type RestroomPace, SHEET_TACK } from '@/cube/entities/world';

import { type Straining, strainingAt } from './cry';

/**
 * How far off its wall a sheet is at a point of it, `x` from its left edge and
 * `y` down from its top: all in the sheet's widths.
 */
export type Relief = (x: number, y: number) => number;

/** How far out the whole of a push gets the paper, and each finger of it, in the sheet's widths. */
const PUSHES_OUT = 0.17;
const DIGS_OUT = 0.085;
const FINGERS = 4;

/** How near its pin the paper is held flat, and how far off it is free, in the sheet's widths. */
const HELD = [0.06, 0.5] as const;

/** The share of itself a push trembles by, either way, where it strains the most. */
const TREMBLING = 0.07;

const Pushes = roll.struct({
  x: roll.uniform(0.3, 0.7),
  y: roll.uniform(0.45, 1.05),
  wide: roll.uniform(0.17, 0.26),
  /** How far it slides along the paper as it strains. */
  slidesX: roll.uniform(-0.12, 0.12),
  slidesY: roll.uniform(-0.12, 0.12),
  finger: roll.over(
    roll.key({ nth: roll.int }),
    roll.struct({
      way: roll.uniform(0, 2 * Math.PI),
      off: roll.uniform(0.1, 0.3),
      wide: roll.uniform(0.045, 0.085),
      out: roll.uniform(0.5, 1),
      /** Times a second it digs in, and where in that it starts. */
      digs: roll.uniform(0.7, 2.2),
      starts: roll.uniform(0, 1),
    }),
  ),
});

const word = pathHash('0');

/** What the drawing of id `sheet` does to its paper as it strains so. */
function reliefOf(
  sheet: string,
  { cry, intoCry, heave, strained, trembles }: Straining,
): Relief {
  const name = `${sheet}/${String(cry.sinceEpoch)}/${String(heave)}`;
  const { x, y, wide, slidesX, slidesY, finger } = rollWith(Pushes, (path) =>
    word(`cube/bulge/${name}/${path}`),
  );
  const trembling =
    1 + TREMBLING * strained * Math.sin(2 * Math.PI * trembles * intoCry);
  const middle = { x: x + slidesX * strained, y: y + slidesY * strained };
  const fingers = Array.from({ length: FINGERS }, (_, nth) => {
    const { way, off, wide: thick, out, digs, starts } = finger.at({ nth });
    const dug = Math.max(0, Math.sin(2 * Math.PI * (digs * intoCry + starts)));
    return {
      x: middle.x + off * Math.cos(way),
      y: middle.y + off * Math.sin(way),
      wide: thick,
      out: DIGS_OUT * out * dug * strained ** 2,
    };
  });
  const places = [
    { ...middle, wide, out: PUSHES_OUT * strained * trembling },
    ...fingers,
  ];
  return (u, v) =>
    places
      .map((place) => {
        const far = Math.hypot(u - place.x, v - place.y) / place.wide;
        return place.out * Math.exp((-far * far) / 2);
      })
      .reduce((sum, out) => sum + out, 0);
}

/**
 * How the drawing of id `sheet` has its paper bulge in a restroom whose clock
 * runs at `pace`, null while it hangs flat: whatever is behind it pushes as hard
 * as the voice strains and trembles with it, and the pin holds.
 */
export function bulgeAt(
  sheet: string,
  pace: RestroomPace,
  at: AtEpoch,
): Relief | null {
  const straining = strainingAt(sheet, pace, at);
  if (straining === null) return null;
  const relief = reliefOf(sheet, straining);
  const hard = lerp(0.45, 1, straining.fierce);
  return (x, y) => {
    const off = Math.hypot(x - 0.5, y - SHEET_TACK.down);
    return hard * smoothstep(...HELD, off) * relief(x, y);
  };
}
