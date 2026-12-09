import type { Sized } from '@/kernel/shared/typings';

import type { IndexedImage } from './indexed-png';

/** sRGB channels, each 0 to 1. */
export type Colour = readonly [number, number, number];

/** An RGB image, three sRGB channels per pixel from 0 to 1, row-major. */
export type RgbImage = Sized & { rgb: Float32Array };

/** Steps per channel of the palette `dithered` quantizes to: 6 × 7 × 6 = 252 colours. */
const LEVELS = [6, 7, 6] as const;

/** A 4 × 4 Bayer matrix, thresholds in `(0, 1)`. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(
  (k) => (k + 0.5) / 16,
);

const PALETTE = Array.from(
  { length: LEVELS[0] * LEVELS[1] * LEVELS[2] },
  (_, k) => {
    const r = k % LEVELS[0];
    const g = Math.floor(k / LEVELS[0]) % LEVELS[1];
    const b = Math.floor(k / (LEVELS[0] * LEVELS[1]));
    return [
      Math.round((255 * r) / (LEVELS[0] - 1)),
      Math.round((255 * g) / (LEVELS[1] - 1)),
      Math.round((255 * b) / (LEVELS[2] - 1)),
    ] as const;
  },
);

/** `value` (0 to 1, held) as one of `levels` steps, rounded at `threshold`. */
function quantized(value: number, levels: number, threshold: number): number {
  const steps = levels - 1;
  const v = Math.min(1, Math.max(0, value)) * steps;
  return Math.min(steps, Math.floor(v + threshold));
}

/**
 * `image` quantized to a fixed 252-colour palette with ordered dithering, so
 * smooth blends survive an indexed PNG.
 */
export function dithered({ width, height, rgb }: RgbImage): IndexedImage {
  const pixels = new Uint8Array(width * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const n = y * width + x;
      const threshold = BAYER[(y % 4) * 4 + (x % 4)] ?? 0.5;
      const [r, g, b] = ([0, 1, 2] as const).map((channel) =>
        quantized(rgb[3 * n + channel] ?? 0, LEVELS[channel], threshold),
      );
      pixels[n] = (r ?? 0) + LEVELS[0] * ((g ?? 0) + LEVELS[1] * (b ?? 0));
    }
  }
  return { width, height, pixels, palette: PALETTE };
}

/** The colour at `t` (0 to 1, held) along `stops`, evenly spaced, linear between. */
export function alongRamp(stops: readonly Colour[], t: number): Colour {
  const held = Math.min(1, Math.max(0, t)) * (stops.length - 1);
  const k = Math.min(stops.length - 2, Math.floor(held));
  const s = held - k;
  const a = stops[k] ?? [0, 0, 0];
  const b = stops[k + 1] ?? a;
  return [
    a[0] + (b[0] - a[0]) * s,
    a[1] + (b[1] - a[1]) * s,
    a[2] + (b[2] - a[2]) * s,
  ];
}

/** `colours` mixed by `weights`, which sum to 1. */
export function mixed(
  colours: readonly Colour[],
  weights: readonly number[],
): Colour {
  let r = 0;
  let g = 0;
  let b = 0;
  for (const [k, w] of weights.entries()) {
    const c = colours[k] ?? [0, 0, 0];
    r += w * c[0];
    g += w * c[1];
    b += w * c[2];
  }
  return [r, g, b];
}
