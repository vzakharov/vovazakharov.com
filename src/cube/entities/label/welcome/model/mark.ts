import type { Spot } from '@/cube/shared/matchbox-label';

import { rect, set, type Shape } from '../../shape';

/** How many floors are told apart, each half as high as the one over it. */
const FLOORS = 7;

/** How wide the line between two floors is, of the cube's side, and at most of the floor over it. */
const LINE = { side: 0.026, floor: 0.3 };

/** The cube's own black, grey and light. */
export const MARK_INKS = {
  side: 0x0c_0f_15,
  floors: 0x34_3a_45,
  lines: 0x9a_d8_ff,
} as const;

/** The mark's parts, each in the ink of its name. */
type Mark = {
  /** The whole side, which the floors that are black leave showing. */
  side: Shape;
  /** Every other floor, which is grey. */
  floors: Shape;
  /** The lines of light between them. */
  lines: Shape;
};

/**
 * The cube as it stands on its island, one side seen face on: its floors as
 * bands, black and grey by turns, each half as high as the one over it down to
 * where they run into one light. Its middle is `at`, and `size` is half its side.
 */
export function cubeMark(at: Spot, size: number): Mark {
  const floors = Array.from({ length: FLOORS }, (_, i) => ({
    top: 2 * 0.5 ** i - 1,
    foot: 2 * 0.5 ** (i + 1) - 1,
  }));
  const placed = (shape: Shape): Shape => set(shape, { at, size });
  return {
    side: placed(rect([-1, -1], [1, 1])),
    floors: placed(
      floors
        .filter((_, i) => i % 2 === 1)
        .flatMap(({ top, foot }) => rect([-1, foot], [1, top])),
    ),
    lines: placed([
      ...floors.flatMap(({ top, foot }) => {
        const wide = Math.min(2 * LINE.side, LINE.floor * (top - foot));
        return rect([-1, foot], [1, foot + wide]);
      }),
      ...rect([-1, -1], [1, 2 * 0.5 ** FLOORS - 1]),
    ]),
  };
}
