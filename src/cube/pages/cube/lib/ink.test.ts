import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  type Drawing,
  JOTTED_ON,
  type Stroke,
} from '@/cube/shared/backend-protocol';
import { hex, linear, type Rgb } from '@/cube/shared/lib/colour';

import { drawInk, drawPart, type Inking, LOOKS_AHEAD } from './ink';
import { SHEET_TONE } from './sheet-paper';

const BLUE = { ink: 0x1f_29_6f };
const RED = { ink: 0xb0_28_30 };
const OLIVE = { ink: 0x6f_6f_00 };

/** A canvas `share` of a pixel to the sheet's unit. */
const sheetOf = (share: number) => ({
  width: JOTTED_ON.wide * share,
  height: JOTTED_ON.tall * share,
});
const FULL = sheetOf(1);

/** A context that keeps what it is told to draw: each path with the ink and the width it is drawn in. */
function noted() {
  const marks: string[] = [];
  const widths: number[] = [];
  const tones = new Set<string>();
  const scales: number[][] = [];
  let path: string[] = [];
  const context: Inking = {
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    strokeStyle: '',
    fillStyle: '',
    globalCompositeOperation: 'source-over',
    save: () => {
      path = [];
    },
    restore: () => {
      path = [];
    },
    scale: (x, y) => {
      scales.push([x, y]);
    },
    beginPath: () => {
      path = [];
    },
    moveTo: (x, y) => {
      path.push(`M${x},${y}`);
    },
    lineTo: (x, y) => {
      path.push(`L${x},${y}`);
    },
    arc: (x, y, radius) => {
      path.push(`O${x},${y},${radius}`);
    },
    stroke: () => {
      widths.push(context.lineWidth);
      if (typeof context.strokeStyle === 'string') {
        tones.add(context.strokeStyle);
      }
      marks.push(
        `${JSON.stringify(context.strokeStyle)} ${context.lineWidth} ${path.join(' ')}`,
      );
    },
    fill: () => {
      marks.push(`${JSON.stringify(context.fillStyle)} ${path.join(' ')}`);
    },
  };
  return { context, marks, widths, tones, scales };
}

const marksOf = (drawing: Drawing, sized = FULL): string[] => {
  const { context, marks } = noted();
  drawInk(context, drawing, sized);
  return marks;
};

/** The mean width `stroke`'s lines are drawn in. */
const widthOf = (stroke: Stroke, sized = FULL): number => {
  const { context, widths } = noted();
  drawInk(context, [stroke], sized);
  return widths.reduce((sum, width) => sum + width, 0) / widths.length;
};

const wave: Stroke = {
  ...BLUE,
  points: Array.from({ length: 24 }, (_, i) => [
    60 + i * 22,
    Math.round(400 + 60 * Math.sin(i / 2)),
  ]).flat(),
};

/** A straight stroke whose points are `apart`. */
const straight = (apart: number): Stroke => ({
  ...BLUE,
  points: Array.from({ length: 6 }, (_, i) => [50 + i * apart, 200]).flat(),
});

const light = (colour: Rgb): number => {
  const [r, g, b] = linear(colour);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05;
};

/** How `colour` stands against the sheet, as WCAG counts contrast. */
const contrast = (colour: number): number =>
  light(SHEET_TONE) / light(hex(colour));

describe('drawInk', () => {
  it('draws one drawing the same way every time', () => {
    assert.deepEqual(marksOf([wave]), marksOf([wave]));
  });

  it('draws a stroke of one point as one dot', () => {
    const marks = marksOf([{ ...BLUE, points: [100, 200] }]);
    assert.equal(marks.length, 1);
    assert.match(marks[0] ?? '', /O100,200,/);
  });

  it('draws a point told twice as if it were told once', () => {
    assert.deepEqual(
      marksOf([{ ...BLUE, points: [100, 200, 100, 200] }]),
      marksOf([{ ...BLUE, points: [100, 200] }]),
    );
  });

  it('draws a fast stroke thinner than a slow one', () => {
    assert.ok(widthOf(straight(100)) < widthOf(straight(6)) * 0.8);
  });

  it('keeps a line from being lost on a small canvas, and leaves it as drawn on others', () => {
    const own = widthOf(wave);
    const [near, far, farther, farthest] = [0.3, 0.15, 0.075, 0.01].map(
      (share) => widthOf(wave, sheetOf(share)) / own,
    );
    assert.ok(near !== undefined && Math.abs(near - 1) < 0.08);
    assert.ok(far !== undefined && far > 1.4);
    assert.ok(farther !== undefined && farther > 2.5);
    assert.ok(farthest !== undefined && farthest < 3.5);
  });

  it('draws each stroke in its own ink, whatever is under it', () => {
    const red = { ...wave, ...RED };
    assert.deepEqual(marksOf([wave, red]), [
      ...marksOf([wave]),
      ...marksOf([red]),
    ]);
    assert.notDeepEqual(marksOf([red]), marksOf([wave]));
  });

  it('lays an ink both darker and lighter than its colour, and never lost on the sheet', () => {
    for (const { ink } of [BLUE, RED, OLIVE]) {
      const { context, tones } = noted();
      drawInk(context, [{ ...wave, ink }], FULL);
      const stands = [...tones].map((tone) =>
        contrast(Number.parseInt(tone.slice(1), 16)),
      );
      assert.ok(Math.max(...stands) > contrast(ink));
      assert.ok(Math.min(...stands) < contrast(ink));
      assert.ok(Math.min(...stands) > 1.5);
    }
  });

  it('fits the sheet to the canvas', () => {
    const { context, scales } = noted();
    drawInk(context, [wave], { width: 350, height: 250 });
    assert.deepEqual(scales, [[0.5, 0.25]]);
  });
});

describe('drawPart', () => {
  it('draws a stroke as it grows just as the whole of it is drawn', () => {
    const { context, marks } = noted();
    const last = wave.points.length / 2 - 1;
    let from = 0;
    for (let reached = 1; reached <= last; reached += 1) {
      const to = reached === last ? last : reached - LOOKS_AHEAD;
      if (to <= from) continue;
      const points = wave.points.slice(0, (reached + 1) * 2);
      drawPart(context, { ...BLUE, points }, { from, to }, FULL);
      from = to;
    }
    assert.deepEqual(marks, marksOf([wave]));
  });
});
