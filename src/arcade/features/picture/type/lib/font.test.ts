import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { canvasOf } from '../../canvas';
import { fontOf } from './font';

const font = fontOf({
  glyphs: null,
  wide: 5,
  tall: 7,
  stem: 1,
  bar: 1,
  leans: false,
  square: false,
  waist: 3,
});

/** `text` in lines of so many letters. */
const linesOf = (text: string, letters: number): string[] =>
  font.wrapped(text, font.widthOf('M'.repeat(letters)));

describe('a face of letters', () => {
  it('breaks its lines between words', () => {
    assert.deepEqual(linesOf('TOO MANY WALLFLOWERS', 11), [
      'TOO MANY',
      'WALLFLOWERS',
    ]);
    assert.deepEqual(linesOf('TOO MANY', 8), ['TOO MANY']);
  });

  it('breaks a word no line holds after its hyphens, or else where it must', () => {
    assert.deepEqual(linesOf('QUAVER-A-GO-GO', 14), ['QUAVER-A-GO-GO']);
    assert.deepEqual(linesOf('QUAVER-A-GO-GO', 9), ['QUAVER-A-', 'GO-GO']);
    assert.deepEqual(linesOf('A GRANDMASTER II', 6), [
      'A',
      'GRANDM',
      'ASTER',
      'II',
    ]);
  });

  it('writes in the ink it is told to, as many times as large', () => {
    const litOf = (times: number): number => {
      const canvas = canvasOf(80, 40);
      font.write(canvas, 'YOU', { x: 1, y: 1 }, { ink: 9, times });
      assert.deepEqual(new Set(canvas.dots), new Set([0, 9]));
      return canvas.dots.filter((dot) => dot === 9).length;
    };
    assert.equal(litOf(2), litOf(1) * 4);
  });
});
