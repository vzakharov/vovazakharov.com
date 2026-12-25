import type { Glass } from '@/arcade/shared/glass';

import type { Canvas, Spot } from '../../canvas';
import { type Palette, type Rgb } from '../../colour';

/** A tube whose beam draws lines, and glows where it has been. */
export type Beam = {
  /** Draws from one place to another in `ink`, `power` 1 being as bright as a line is. */
  line: (from: Spot, to: Spot, ink: number, power?: number) => void;
  /** A bright point, as at the ends of lines. */
  point: (at: Spot, ink: number, power?: number) => void;
  /** Puts all that was drawn, and `canvas` under it, on the glass, and darkens the tube. */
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

type Tube = Pick<Palette, 'colours'> & {
  wide: number;
  tall: number;
  /** The one colour its phosphor has; null for a tube of three guns. */
  phosphor: Rgb | null;
};

export function beamOf({ wide, tall, colours, phosphor }: Tube): Beam {
  const [halfWide, halfTall] = [wide >> 1, tall >> 1];
  const cells = wide * tall;
  const halves = halfWide * halfTall;
  const guns = [0, 1, 2].map((gun) => ({
    sharp: new Float32Array(cells),
    soft: new Float32Array(halves),
    spare: new Float32Array(halves),
    light: Float32Array.from(colours, (colour) => {
      if (phosphor === null) return colour[gun] ?? 0;
      const strength = Math.max(...colour) / 255;
      return (phosphor[gun] ?? 0) * (0.35 + 0.65 * strength);
    }),
  }));

  const lay = (x: number, y: number, ink: number, power: number): void => {
    if (x < 0 || y < 0 || x >= wide || y >= tall) return;
    const at = y * wide + x;
    for (const { sharp, light } of guns) {
      sharp[at] = (sharp[at] ?? 0) + (light[ink] ?? 0) * power;
    }
  };

  const line: Beam['line'] = (from, to, ink, power = 1) => {
    const [dx, dy] = [to.x - from.x, to.y - from.y];
    const isFlat = Math.abs(dx) >= Math.abs(dy);
    const steps = Math.ceil(isFlat ? Math.abs(dx) : Math.abs(dy));
    if (steps > 2048) return;
    for (let step = 0; step <= steps; step += 1) {
      const share = steps === 0 ? 0 : step / steps;
      const [x, y] = [from.x + dx * share, from.y + dy * share];
      if (isFlat) {
        const top = Math.floor(y);
        lay(Math.round(x), top, ink, power * (1 - y + top));
        lay(Math.round(x), top + 1, ink, power * (y - top));
      } else {
        const left = Math.floor(x);
        lay(left, Math.round(y), ink, power * (1 - x + left));
        lay(left + 1, Math.round(y), ink, power * (x - left));
      }
    }
  };

  return {
    line,
    point: ({ x, y }, ink, power = 1) => {
      const [left, top] = [Math.round(x), Math.round(y)];
      lay(left, top, ink, power * 1.6);
      for (const [dx, dy] of [
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
      ] as const) {
        lay(left + dx, top + dy, ink, power * 0.45);
      }
    },
    develop: (canvas, { pixels }) => {
      for (const [gun, { sharp, soft, spare, light }] of guns.entries()) {
        for (let at = 0; at < cells; at += 1) {
          const ink = canvas.dots[at] ?? 0;
          if (ink !== 0) sharp[at] = (sharp[at] ?? 0) + (light[ink] ?? 0) * 0.9;
        }
        for (let y = 0; y < halfTall; y += 1) {
          for (let x = 0; x < halfWide; x += 1) {
            const at = y * 2 * wide + x * 2;
            soft[y * halfWide + x] =
              (sharp[at] ?? 0) +
              (sharp[at + 1] ?? 0) +
              (sharp[at + wide] ?? 0) +
              (sharp[at + wide + 1] ?? 0);
          }
        }
        smear(soft, spare, halfTall, halfWide, halfWide, 1);
        smear(spare, soft, halfWide, 1, halfTall, halfWide);
        for (let y = 0; y < tall; y += 1) {
          const half = Math.min(halfTall - 1, y >> 1) * halfWide;
          for (let x = 0; x < wide; x += 1) {
            const at = y * wide + x;
            pixels[at * 4 + gun] =
              (sharp[at] ?? 0) + (soft[half + (x >> 1)] ?? 0) * 0.5;
          }
        }
        sharp.fill(0);
      }
      for (let at = 3; at < pixels.length; at += 4) pixels[at] = 255;
    },
  };
}
