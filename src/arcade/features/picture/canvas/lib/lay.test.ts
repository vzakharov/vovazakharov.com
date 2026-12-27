import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { type Canvas, canvasOf } from '../model/canvas';
import { inkInRow, lay, layStretched } from './lay';

/** Two dots of a row's own inks over nothing and one of the glass's. */
const picture: Canvas = { wide: 2, tall: 2, dots: Uint8Array.of(1, 2, 0, 48) };

const dotsOf = (paint: (canvas: Canvas) => void): number[] => {
  const canvas = canvasOf(4, 2);
  canvas.dots.fill(9);
  paint(canvas);
  return [...canvas.dots];
};

describe('laying a picture over a canvas', () => {
  it('has a row’s own inks become that row’s, and no other', () => {
    assert.deepEqual([inkInRow(3, 5), inkInRow(48, 5)], [43, 48]);
    const dots = dotsOf((canvas) => {
      lay(canvas, picture, { x: 1, y: 0 }, { inkRow: 2 });
    });
    assert.deepEqual(dots, [9, 17, 18, 9, 9, 9, 48, 9]);
  });

  it('turns it about', () => {
    const dots = dotsOf((canvas) => {
      lay(canvas, picture, { x: 0, y: 0 }, { flip: true });
    });
    assert.deepEqual(dots, [2, 1, 9, 9, 48, 9, 9, 9]);
  });

  it('stretches it, in the row it is given', () => {
    const dots = dotsOf((canvas) => {
      const box = { x: 0, y: 0, wide: 4, tall: 2 };
      layStretched(canvas, picture, box, { inkRow: 1, flip: false });
    });
    assert.deepEqual(dots, [9, 9, 10, 10, 9, 9, 48, 48]);
  });

  it('leaves out what is past the edges', () => {
    const dots = dotsOf((canvas) => {
      lay(canvas, picture, { x: 3, y: -1 });
      lay(canvas, picture, { x: -1, y: 1 });
      lay(canvas, picture, { x: 40, y: 40 });
    });
    assert.deepEqual(dots, [9, 9, 9, 9, 2, 9, 9, 9]);
  });
});
