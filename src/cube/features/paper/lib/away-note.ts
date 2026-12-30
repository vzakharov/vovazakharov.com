import { memo } from '@/dice/shared/lib/memo';
import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import type { Drawing } from '@/cube/shared/backend-protocol';
import { inkOf } from '@/cube/entities/world';

import { written } from './written';

/** What it says, row by row: Christopher Robin's note, from “The House at Pooh Corner”. */
const SAYS = ['gon out', 'backson', 'bisy', 'backson'] as const;

/** What it writes with: pens that all come in inks one can read from the stall's door. */
const PENS = ['marker', 'lipstick'] as const;

const Note = roll.struct({
  pen: roll.pick(PENS.length),
  shade: roll.uniform(0, 1),
  hand: roll.pick(1000),
  /** How far down the sheet it begins, and how it slopes. */
  down: roll.uniform(300, 380),
  tilt: roll.uniform(-0.07, 0.03),
});

/** How tall a capital is, and where a line begins, in the units a sheet is drawn on by. */
const CAP = 62;
const LEFT = 85;

const word = pathHash('0');
const notes = memo<Drawing>(16);

/**
 * The note the drawing `drawing` names has left, as strokes of a pen like any
 * other, in an ink and a hand of its own.
 */
export const awayNote = (drawing: string): Drawing =>
  notes(drawing, () => {
    const { pen, shade, hand, down, tilt } = rollWith(Note, (path) =>
      word(`cube/away/${drawing}/${path}`),
    );
    const kind = PENS[pen] ?? PENS[0];
    const ink = inkOf(kind, shade);
    const [cos, sin] = [CAP * Math.cos(tilt), CAP * Math.sin(tilt)];
    return written(SAYS, hand).map((line) => ({
      kind,
      ink,
      points: line.flatMap(([x, y]) => [
        Math.round(LEFT + x * cos + y * sin),
        Math.round(down + x * sin - y * cos),
      ]),
    }));
  });
