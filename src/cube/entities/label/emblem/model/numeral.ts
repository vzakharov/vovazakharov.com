import type { Spot } from '@/cube/shared/matchbox-label';

import { band, HALF_TURN, set, type Shape, stroke } from '../../shape';

/** How wide a numeral's stroke is, of a figure 2 high and about 1 wide. */
const WIDE = 0.27;

const line = (a: Spot, b: Spot): Shape => stroke(a, b, WIDE);
/** A bowl of radius `r`, from `from` to `to` half turns round. */
const bowl = (at: Spot, r: number, from: number, to: number): Shape =>
  band(at, r, WIDE, from * HALF_TURN, to * HALF_TURN);

const six: Shape = [
  ...bowl([0, -0.42], 0.4, 0, 2),
  ...line([-0.4, -0.42], [0.12, 0.92]),
];

/** The ten figures, 0 first. */
const FIGURES: readonly Shape[] = [
  [
    ...bowl([0, 0.42], 0.4, 0, 1),
    ...bowl([0, -0.42], 0.4, 1, 2),
    ...line([-0.4, -0.42], [-0.4, 0.42]),
    ...line([0.4, -0.42], [0.4, 0.42]),
  ],
  [
    ...line([0.04, -0.95], [0.04, 0.95]),
    ...line([0.04, 0.84], [-0.32, 0.5]),
    ...line([-0.32, -0.84], [0.4, -0.84]),
  ],
  [
    ...bowl([0, 0.42], 0.4, -0.2, 0.95),
    ...line([0.34, 0.2], [-0.38, -0.8]),
    ...line([-0.5, -0.83], [0.5, -0.83]),
  ],
  [...bowl([0, 0.42], 0.38, -0.5, 0.9), ...bowl([0, -0.4], 0.42, -0.9, 0.5)],
  [
    ...line([0.2, -0.95], [0.2, 0.95]),
    ...line([0.18, 0.9], [-0.46, -0.3]),
    ...line([-0.56, -0.34], [0.54, -0.34]),
  ],
  [
    ...bowl([-0.04, -0.36], 0.44, -0.85, 0.65),
    ...line([-0.32, 0.02], [-0.26, 0.92]),
    ...line([-0.38, 0.81], [0.42, 0.81]),
  ],
  six,
  [...line([-0.46, 0.81], [0.5, 0.81]), ...line([0.38, 0.78], [-0.16, -0.95])],
  [...bowl([0, 0.44], 0.36, 0, 2), ...bowl([0, -0.41], 0.43, 0, 2)],
  set(six, { turned: HALF_TURN }),
];

/** `count` in figures, their middle at the middle, each 2 high. */
export function numeral(count: number): Shape {
  const figures = Array.from(String(count), Number);
  return figures.flatMap((figure, i) =>
    set(FIGURES[figure] ?? [], {
      at: [(i - (figures.length - 1) / 2) * 1.2, 0],
    }),
  );
}
