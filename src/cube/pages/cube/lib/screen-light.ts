import type { Glass } from '@/arcade/shared/glass';

import type { Rgb } from '@/cube/shared/lib/colour';

/** Dots between two that are counted: a prime, so that no picture's own grid lines up with it. */
const EVERY = 61;

/** What each value a dot may have is in light. */
const LIGHT_OF = Float32Array.from(
  { length: 256 },
  (_, at) => (at / 255) ** 2.2,
);

/** The mean light of `glass`'s picture, near enough for what it throws on a floor. */
export function meanLight({ pixels }: Glass): Rgb {
  let [r, g, b, count] = [0, 0, 0, 0];
  for (let at = 0; at < pixels.length; at += EVERY * 4) {
    r += LIGHT_OF[pixels[at] ?? 0] ?? 0;
    g += LIGHT_OF[pixels[at + 1] ?? 0] ?? 0;
    b += LIGHT_OF[pixels[at + 2] ?? 0] ?? 0;
    count += 1;
  }
  return count === 0 ? [0, 0, 0] : [r / count, g / count, b / count];
}
