import type { Point } from '@/scene/shared/lib/plane';

import { centreOf, edgePoint, type Rect } from '@/board/shared/lib/camera';
import type { LineItem } from '@/board/entities/item';

import { type Drawn, handStroke, tiltOf, weightOf } from './hand.ts';

export type Joined = Drawn & {
  /** The fainter second pass beside the first. */
  echo: string;
  /** The line's words, lifted off the curve and a little tilted. */
  label: (Point & { text: string; transform: string }) | undefined;
  /** The box its two ends span, which the curve bows out of. */
  chord: Rect;
};

/** `line` drawn from edge to edge of the items it joins, which stand at `from` and `to`. */
export function joined(line: LineItem, from: Rect, to: Rect): Joined {
  const a = edgePoint(from, centreOf(to));
  const b = edgePoint(to, centreOf(from));
  const { d, mid } = handStroke(a, b, line);
  const text = line.label ?? '';
  return {
    d,
    echo: handStroke(a, b, line, 1).d,
    label:
      text === ''
        ? undefined
        : {
            text,
            ...mid,
            y: mid.y - 12 * weightOf(line),
            transform: `rotate(${tiltOf(line.id, 'sticky')} ${mid.x} ${mid.y})`,
          },
    chord: {
      x: Math.min(a.x, b.x),
      y: Math.min(a.y, b.y),
      width: Math.abs(a.x - b.x),
      height: Math.abs(a.y - b.y),
    },
  };
}
