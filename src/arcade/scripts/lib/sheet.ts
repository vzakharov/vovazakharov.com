/** Glasses side by side in one PNG, for an eye to judge. */
import { writeFileSync } from 'node:fs';

import type { Glass } from '@/arcade/shared/glass';

import { type Picture, pngOf } from '@/kernel/scripts/lib/png';

/** `glass` with every dot of it `scale` pixels wide. */
function enlarged({ wide, tall, pixels }: Glass, scale: number): Picture {
  const [width, height] = [wide * scale, tall * scale];
  const rgb = new Uint8Array(width * height * 3);
  for (let y = 0; y < height; y += 1) {
    const from = Math.floor(y / scale) * wide;
    for (let x = 0; x < width; x += 1) {
      const at = (from + Math.floor(x / scale)) * 4;
      rgb.set(pixels.subarray(at, at + 3), (y * width + x) * 3);
    }
  }
  return { width, height, rgb };
}

/** The gap between two glasses, in dots. */
const GAP = 6;

/** Writes `rows` of glasses, each row as wide as it is, to `path`. */
export function writeSheet(
  path: string,
  rows: ReadonlyArray<readonly Glass[]>,
  scale = 1,
): void {
  const sum = (sizes: readonly number[]): number =>
    sizes.reduce((all, size) => all + size + GAP, GAP);
  const wide = Math.max(...rows.map((row) => sum(row.map((one) => one.wide))));
  const talls = rows.map((row) => Math.max(0, ...row.map((one) => one.tall)));
  const tall = sum(talls);
  const pixels = new Uint8ClampedArray(wide * tall * 4).fill(48);
  let top = GAP;
  for (const [n, row] of rows.entries()) {
    let left = GAP;
    for (const glass of row) {
      for (let y = 0; y < glass.tall; y += 1) {
        const from = y * glass.wide * 4;
        pixels.set(
          glass.pixels.subarray(from, from + glass.wide * 4),
          ((top + y) * wide + left) * 4,
        );
      }
      left += glass.wide + GAP;
    }
    top += (talls[n] ?? 0) + GAP;
  }
  writeFileSync(path, pngOf(enlarged({ wide, tall, pixels }, scale)));
}
