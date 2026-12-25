import type { Glass } from '@/arcade/shared/glass';

import type { Box, Canvas, Spot } from '../../canvas';
import { isGround, type Palette, type Rgb } from '../../colour';
import { packed, wordsOf } from './raster';

/** A tube whose beam draws lines, and glows where it has been. */
export type Beam = {
  /** Draws from one place to another in `ink`, `power` 1 being as bright as a line is. */
  line: (from: Spot, to: Spot, ink: number, power?: number) => void;
  /** A bright point, as at the ends of lines. */
  point: (at: Spot, ink: number, power?: number) => void;
  /** Keeps what is drawn from now on within `box`. */
  within: (box: Box) => void;
  /** Puts all that was drawn on the glass, `canvas` over it where it has a dot, and darkens the tube. */
  develop: (canvas: Canvas, glass: Glass) => void;
};

/** How far a glow reaches, in the dots of a picture half as fine. */
const REACH = 3;

/** Runs a mean of `REACH` either side along lines of `many` numbers `step` apart. */
function smear(
  from: Float32Array,
  to: Float32Array,
  lines: number,
  apart: number,
  many: number,
  step: number,
): void {
  const share = 1 / (REACH * 2 + 1);
  for (let line = 0; line < lines; line += 1) {
    const start = line * apart;
    let sum = 0;
    for (let n = 0; n < REACH; n += 1) sum += from[start + n * step] ?? 0;
    for (let n = 0; n < many; n += 1) {
      const next = n + REACH;
      const last = n - REACH - 1;
      if (next < many) sum += from[start + next * step] ?? 0;
      if (last >= 0) sum -= from[start + last * step] ?? 0;
      to[start + n * step] = sum * share;
    }
  }
}

type Tube = {
  wide: number;
  tall: number;
  colours: Palette['colours'];
  /** The one colour its phosphor has; null for a tube of three guns. */
  phosphor: Rgb | null;
};

/** The light one gun has thrown on the tube, dot by dot, and its glow in dots half as fine. */
type Gun = {
  sharp: Float32Array;
  soft: Float32Array;
  spare: Float32Array;
  /** How much of it there is in each ink. */
  light: Float32Array;
  /** What each amount of it is on the glass. */
  seen: Uint32Array;
};

/** The longest line drawn, in dots: one longer comes of a point behind the eye. */
const LONGEST = 2048;

/** Between which shares of the way from `from` to as far as `by` past it a place is no less than `least` and no more than `most`. */
function shareWithin(
  from: number,
  by: number,
  least: number,
  most: number,
): readonly [number, number] {
  if (by === 0) return [0, 1];
  const [one, other] = [(least - from) / by, (most - from) / by];
  return [Math.max(0, Math.min(one, other)), Math.min(1, Math.max(one, other))];
}

/** How many times as bright as a line the brightest light that is told from a brighter one is. */
const BRIGHTEST = 3;

/** What each whole amount of light on the tube is on the glass, where 255 is `colour`: whiter, the more there is over it. */
const lightsIn = (colour: Rgb): Uint32Array =>
  Uint32Array.from({ length: 256 * BRIGHTEST }, (_, light) => {
    const [red, green, blue] = colour.map((most) =>
      Math.min(255, Math.round((most * light) / 255)),
    );
    return packed([red ?? 0, green ?? 0, blue ?? 0]);
  });

const PRIMARIES_OF_LIGHT: readonly Rgb[] = [
  [255, 0, 0],
  [0, 255, 0],
  [0, 0, 255],
];

export function beamOf({ wide, tall, colours, phosphor }: Tube): Beam {
  const [halfWide, halfTall] = [wide >> 1, tall >> 1];
  const cells = wide * tall;
  const halves = halfWide * halfTall;
  const guns = (phosphor === null ? PRIMARIES_OF_LIGHT : [phosphor]).map(
    (own, nth): Gun => ({
      sharp: new Float32Array(cells),
      soft: new Float32Array(halves),
      spare: new Float32Array(halves),
      seen: lightsIn(own),
      light: Float32Array.from(colours, (colour, ink) => {
        if (isGround(ink)) return 0;
        if (phosphor === null) return colour[nth] ?? 0;
        return 255 * 0.35 + 0.65 * Math.max(...colour);
      }),
    }),
  );
  const black = packed([0, 0, 0]);

  let [left, top, right, foot] = [0, 0, wide, tall];
  const lay = (x: number, y: number, ink: number, power: number): void => {
    if (x < left || y < top || x >= right || y >= foot) return;
    const at = y * wide + x;
    const half = (y >> 1) * halfWide + (x >> 1);
    for (const { sharp, soft, light } of guns) {
      const more = (light[ink] ?? 0) * power;
      sharp[at] = (sharp[at] ?? 0) + more;
      soft[half] = (soft[half] ?? 0) + more;
    }
  };
  /** Adds one gun's light, and its glow, to what is on the glass. */
  const shine = (words: Uint32Array, { sharp, soft, seen }: Gun): void => {
    const most = seen.length - 1;
    for (let row = 0; row < halfTall * 2; row += 1) {
      const start = (row >> 1) * halfWide;
      for (let n = 0; n < halfWide; n += 1) {
        const glow = (soft[start + n] ?? 0) * 0.5;
        // Most of a tube of lines is dark.
        if (glow < 0.05) continue;
        const at = row * wide + n * 2;
        const one = Math.min(most, Math.floor((sharp[at] ?? 0) + glow));
        const other = Math.min(most, Math.floor((sharp[at + 1] ?? 0) + glow));
        words[at] = (words[at] ?? 0) | (seen[one] ?? 0);
        words[at + 1] = (words[at + 1] ?? 0) | (seen[other] ?? 0);
      }
    }
  };
  /** Puts what is on `canvas` in the place of what the beam has drawn there. */
  const layOver = ({ dots }: Canvas): void => {
    for (let at = 0; at < cells; at += 1) {
      const ink = dots[at] ?? 0;
      if (ink === 0) continue;
      const half = Math.floor(at / wide / 2) * halfWide + (at % wide >> 1);
      for (const { sharp, soft, light } of guns) {
        const own = (light[ink] ?? 0) * 0.9;
        soft[half] = (soft[half] ?? 0) + own - (sharp[at] ?? 0);
        sharp[at] = own;
      }
    }
  };

  const line: Beam['line'] = (from, to, ink, power = 1) => {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const isFlat = Math.abs(dx) >= Math.abs(dy);
    const steps = Math.ceil(isFlat ? Math.abs(dx) : Math.abs(dy));
    if (steps > LONGEST) return;
    // Only as much of it as is on the tube: most of a line that comes near the eye is not.
    const [first, last] = shareWithin(
      isFlat ? from.x : from.y,
      isFlat ? dx : dy,
      isFlat ? left : top,
      isFlat ? right : foot,
    );
    // Without its last dot, which is the first of the line that goes on from it.
    const end = Math.min(steps, Math.ceil(last * steps) + 1);
    for (let step = Math.floor(first * steps); step < end; step += 1) {
      const x = from.x + (dx * step) / steps;
      const y = from.y + (dy * step) / steps;
      if (isFlat) {
        const [column, row] = [Math.round(x), Math.floor(y)];
        lay(column, row, ink, power * (1 - y + row));
        lay(column, row + 1, ink, power * (y - row));
      } else {
        const [column, row] = [Math.floor(x), Math.round(y)];
        lay(column, row, ink, power * (1 - x + column));
        lay(column + 1, row, ink, power * (x - column));
      }
    }
  };

  return {
    line,
    within: (box) => {
      left = Math.max(0, Math.round(box.x));
      top = Math.max(0, Math.round(box.y));
      right = Math.min(wide, Math.round(box.x + box.wide));
      foot = Math.min(tall, Math.round(box.y + box.tall));
    },
    point: ({ x, y }, ink, power = 1) => {
      const [atX, atY] = [Math.round(x), Math.round(y)];
      lay(atX, atY, ink, power * 1.6);
      for (const [dx, dy] of [
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
      ] as const) {
        lay(atX + dx, atY + dy, ink, power * 0.45);
      }
    },
    develop: (canvas, glass) => {
      layOver(canvas);
      for (const { soft, spare } of guns) {
        smear(soft, spare, halfTall, halfWide, halfWide, 1);
        smear(spare, soft, halfWide, 1, halfTall, halfWide);
      }
      const words = wordsOf(glass);
      words.fill(black);
      for (const gun of guns) shine(words, gun);
      for (const { sharp, soft } of guns) {
        sharp.fill(0);
        soft.fill(0);
      }
    },
  };
}
