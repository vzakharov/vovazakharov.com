/**
 * Each line of a board worked out once from the sizes of the cards it joins:
 * the curve, where its label sits, and the box it is drawn within.
 */
import type { Point } from '@/scene/shared/lib/plane';

import {
  centreOf,
  edgePoint,
  type Rect,
  union,
} from '@/board/shared/lib/camera';
import type { LineItem } from '@/board/entities/item';
import {
  type Drawn,
  handStroke,
  tiltOf,
  weightOf,
} from '@/board/features/drawing';

import { grown } from './view.ts';

export type DrawnLine = Drawn & {
  line: LineItem;
  /** The fainter second pass beside the first. */
  echo: string;
  label: (Point & { text: string; transform: string }) | undefined;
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
    const a = edgePoint(from, centreOf(to));
    const b = edgePoint(to, centreOf(from));
    const { d, mid } = handStroke(a, b, line);
    const text = line.label ?? '';
    const chord = union([a, b].map((end) => ({ ...end, width: 0, height: 0 })));
    if (chord === undefined) return [];
    const weight = weightOf(line);
    return [
      {
        line,
        d,
        echo: handStroke(a, b, line, 1).d,
        label:
          text === ''
            ? undefined
            : {
                text,
                ...mid,
                y: mid.y - 12 * weight,
                transform: `rotate(${tiltOf(line.id, 'sticky')} ${mid.x} ${mid.y})`,
              },
        bounds: grown(
          chord,
          Math.hypot(chord.width, chord.height) * MOST_BOW +
            PEN * weight +
            text.length * LETTER,
        ),
      },
    ];
  });
}
