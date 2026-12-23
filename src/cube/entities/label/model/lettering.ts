import type { Dice } from './dice';
import { rect, type Shape } from './shapes';

/** A letter's width, its strokes' and the gap after it, of its height. */
const LETTER = { wide: 0.62, stroke: 0.2, gap: 0.24 };

/** The parts a letter may have besides its stem, as the corners of each, of its box. */
const PARTS = [
  { part: 'top', from: [0, 1 - LETTER.stroke], to: [LETTER.wide, 1] },
  { part: 'waist', from: [0, 0.4], to: [LETTER.wide * 0.85, 0.6] },
  { part: 'foot', from: [0, 0], to: [LETTER.wide, LETTER.stroke] },
  {
    part: 'side',
    from: [LETTER.wide - LETTER.stroke, 0],
    to: [LETTER.wide, 1],
  },
] as const;

/**
 * A line of capitals `high`, no longer than `long`, its middle at `up`: they
 * are of no alphabet, and there is nothing to read in them.
 */
export function lettering(
  dice: Dice,
  long: number,
  high: number,
  up: number,
): Shape {
  const pace = (LETTER.wide + LETTER.gap) * high;
  const most = Math.floor(long / pace);
  const count = Math.max(3, Math.round(most * (0.6 + 0.4 * dice('long'))));
  const space = Math.round(count * (0.3 + 0.4 * dice('space')));
  const from = (-count * pace + LETTER.gap * high) / 2;
  return Array.from({ length: count }, (_, i) => i).flatMap((i) => {
    if (i === space && count > 5) return [];
    const at = (x: number, y: number) =>
      [from + i * pace + x * high, up + (y - 0.5) * high] as const;
    const parts = PARTS.filter(
      ({ part }) => dice(`${part}/${String(i)}`) < 0.55,
    );
    return [
      ...rect(at(0, 0), at(LETTER.stroke, 1)),
      ...parts.flatMap(({ from: [x0, y0], to: [x1, y1] }) =>
        rect(at(x0, y0), at(x1, y1)),
      ),
    ];
  });
}
