/**
 * Each line of a board worked out once from the sizes of the cards it joins:
 * the curve, where its label sits, and the box it is drawn within.
 */
import type { Rect } from '@/board/shared/lib/camera';
import type { LineItem } from '@/board/entities/item';
import { type Joined, joined, weightOf } from '@/board/features/drawing';

import { grown } from './view.ts';

export type DrawnLine = Joined & {
  line: LineItem;
  bounds: Rect;
};

/** A curve bows by at most this share of its length, both control points at their widest. */
const MOST_BOW = 0.26;
/** Room for the arrowhead and the pen's width. */
const PEN = 40;
/** About what one letter of a label takes, its half on each side. */
const LETTER = 9;

export function drawnLines(
  lines: readonly LineItem[],
  rects: ReadonlyMap<string, Rect>,
): DrawnLine[] {
  return lines.flatMap((line) => {
    const from = rects.get(line.from);
    const to = rects.get(line.to);
    if (from === undefined || to === undefined) return [];
    const drawn = joined(line, from, to);
    const { chord, label } = drawn;
    return [
      {
        line,
        ...drawn,
        bounds: grown(
          chord,
          Math.hypot(chord.width, chord.height) * MOST_BOW +
            PEN * weightOf(line) +
            (label?.text.length ?? 0) * LETTER,
        ),
      },
    ];
  });
}
