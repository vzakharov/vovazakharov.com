import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { describe, it } from 'node:test';

import { PEN_KINDS, type Stroke } from '@/cube/shared/backend-protocol';

import { drawPart, lastPoint, LOOKS_AHEAD } from './ink';
import {
  BLUE,
  contrast,
  FULL,
  inked,
  marksOf,
  noted,
  sheetOf,
  straightIn,
  waveIn,
  widthOf,
} from './ink.test-kit';

const RED = 0xb0_28_30;
const OLIVE = 0x6f_6f_00;

describe('drawInk', () => {
  for (const kind of PEN_KINDS) {
    const wave = waveIn(kind);
    const at = (...points: number[]): Stroke => ({ kind, ink: BLUE, points });

    it(`draws one drawing in ${kind} the same way every time`, () => {
      assert.deepEqual(marksOf([wave]), marksOf([wave]));
    });

    it(`draws a point told twice in ${kind} as if it were told once`, () => {
      const once = marksOf([at(100, 200)]);
      assert.ok(once.length > 0);
      assert.deepEqual(marksOf([at(100, 200, 100, 200)]), once);
    });

    it(`draws each stroke of ${kind} in its own ink, whatever is under it`, () => {
      const red = { ...wave, ink: RED };
      assert.deepEqual(marksOf([wave, red]), [
        ...marksOf([wave]),
        ...marksOf([red]),
      ]);
      assert.notDeepEqual(marksOf([red]), marksOf([wave]));
    });

    it(`keeps the darker of two inks where ${kind} crosses, whichever is on top`, () => {
      assert.deepEqual([...inked([wave, at(9, 9)]).blends], ['darken']);
    });
  }

  it('draws a ballpoint’s stroke of one point as one dot', () => {
    const marks = marksOf([
      { kind: 'ballpoint', ink: BLUE, points: [100, 200] },
    ]);
    assert.equal(marks.length, 1);
    assert.match(marks[0] ?? '', /O100,200,/);
  });

  it('draws a fast stroke thinner than a slow one', () => {
    const [fast, slow] = [100, 6].map((apart) =>
      widthOf(straightIn('ballpoint', apart)),
    );
    assert.ok(fast !== undefined && slow !== undefined && fast < slow * 0.8);
  });

  it('keeps a line from being lost on a small canvas, and leaves it as drawn on others', () => {
    const wave = waveIn('ballpoint');
    const own = widthOf(wave);
    const [near, far, farther, farthest] = [0.3, 0.15, 0.075, 0.01].map(
      (share) => widthOf(wave, sheetOf(share)) / own,
    );
    assert.ok(near !== undefined && Math.abs(near - 1) < 0.08);
    assert.ok(far !== undefined && far > 1.4);
    assert.ok(farther !== undefined && farther > 2.5);
    assert.ok(farthest !== undefined && farthest < 3.5);
  });

  it('lays an ink both darker and lighter than its colour, and never lost on the sheet', () => {
    for (const ink of [BLUE, RED, OLIVE]) {
      const own = contrast(`#${ink.toString(16).padStart(6, '0')}`);
      const { tones } = inked([waveIn('ballpoint', ink)]);
      const stands = [...tones].map((tone) => contrast(tone));
      assert.ok(Math.max(...stands) > own);
      assert.ok(Math.min(...stands) < own);
      assert.ok(Math.min(...stands) > 1.5);
    }
  });

  it('fits the sheet to the canvas', () => {
    const { scales } = inked([waveIn('ballpoint')], {
      width: 350,
      height: 250,
    });
    assert.deepEqual(scales, [[0.5, 0.25]]);
  });

  it('draws in ballpoint what it always has, drawings that hang for good being made of it', () => {
    const drawing = [waveIn('ballpoint'), straightIn('ballpoint', 40)];
    const marks = marksOf([
      ...drawing,
      { kind: 'ballpoint', ink: RED, points: [90, 90] },
    ])
      .join('\n')
      // To what an eye could tell, not to what two engines' sines may differ by.
      .replaceAll(/-?\d+\.\d+/g, (number) => Number(number).toFixed(2));
    assert.equal(
      createHash('sha256').update(marks).digest('hex'),
      '9828e8d0ebaf8fa4d26c525d2abf3b405df6e811c4238c0634cd122dd8e1cff6',
    );
  });
});

describe('drawPart', () => {
  for (const kind of PEN_KINDS) {
    it(`draws a stroke of ${kind} as it grows just as the whole of it is drawn`, () => {
      const wave = waveIn(kind);
      const { context, marks } = noted();
      const last = lastPoint(wave);
      let from = 0;
      for (let reached = 1; reached <= last; reached += 1) {
        const to = reached === last ? last : reached - LOOKS_AHEAD;
        if (to <= from) continue;
        const points = wave.points.slice(0, (reached + 1) * 2);
        drawPart(context, { ...wave, points }, { from, to }, FULL);
        from = to;
      }
      assert.deepEqual(marks, marksOf([wave]));
    });
  }
});
