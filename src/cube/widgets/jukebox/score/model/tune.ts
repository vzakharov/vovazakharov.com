import {
  isTone,
  type Line,
  nearest,
  pitchAt,
  type Scale,
} from '@/arcade/entities/theme';

import type { Part } from '../../songs';
import { SINGS_UP } from '../config/desk';
import type { Bars, Forced, Handed, Pen } from './bars';

type Singing = Handed & Forced & { part: Extract<Part, 'lead' | 'second'> };

/** A tune sung over `bars`, however many of its bars there are of them. */
export function sung(
  pen: Pen,
  { scale, roots, fromBar }: Bars,
  line: Line,
  { part, by, vigour }: Singing,
): void {
  const up = 12 * (SINGS_UP[by] ?? 0);
  const ends = roots.length * pen.barSteps;
  const from = fromBar * pen.barSteps;
  for (const { onset, stepsLong, scaleDegree } of line) {
    if (onset >= ends) continue;
    const inBar = onset % pen.barSteps;
    pen.plays(part, by, {
      onset: from + onset,
      // A breath before whatever comes next.
      stepsLong: Math.min(ends - onset, stepsLong) - 0.2,
      atSemitone: pitchAt(scale, scaleDegree) + up,
      vigour: vigour * (inBar === 0 ? 1.08 : inBar % 2 === 1 ? 0.88 : 1),
    });
  }
}

const isKept = ({ skips }: Scale['mode'], degree: number): boolean =>
  !skips.includes(((degree % 7) + 7) % 7);

/** `line` as somebody beside its singer has it: on the nearest note of the chord a third or more under. */
export function seconded(
  line: Line,
  { mode }: Scale,
  roots: readonly number[],
  steps: number,
): Line {
  return line.map((tone) => {
    const root = roots[Math.floor(tone.onset / steps) % roots.length] ?? 0;
    const under = nearest(
      tone.scaleDegree - 3,
      (degree) =>
        degree <= tone.scaleDegree - 2 &&
        isKept(mode, degree) &&
        (isTone(degree, root) || tone.stepsLong < 3),
    );
    return { ...tone, scaleDegree: under };
  });
}
