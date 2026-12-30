import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { REST } from '../../signs';
import { type Bubble, bubbleAt, middleAt } from './bubble';
import { BUBBLE } from './line';
import type { Spot } from './page';
import type { Press } from './press';

const VOWEL = 2;

const press = (hushed: number | null): Press => ({
  began: 0,
  signs: [
    { sign: REST, at: 0, high: 0, loud: 1 },
    { sign: VOWEL, at: 30, high: 0, loud: 1 },
    { sign: REST, at: 60, high: 0, loud: 1 },
  ],
  spoke: 30,
  hushed,
});

const at = (moment: number, hushed: number | null = null): Bubble | null =>
  bubbleAt(press(hushed), moment, { aside: 1 });

const wideOf = (edge: readonly Spot[]): number => {
  const xs = edge.map(([x]) => x);
  return Math.max(...xs) - Math.min(...xs);
};

/** Twice the area `corners` go round, over 0 where they go counterclockwise as read. */
const around = (corners: readonly Spot[]): number => {
  let sum = 0;
  for (const [i, [x, y]] of corners.entries()) {
    const [nx, ny] = corners[(i + 1) % corners.length] ?? [0, 0];
    sum += y * nx - x * ny;
  }
  return sum;
};

describe('a bubble', () => {
  it('waits for the first sound', () => {
    assert.equal(at(0.2), null);
    assert.ok(at(0.4)?.board);
  });

  it('grows with the line, to two heads wide at the most', () => {
    const wides = [0.55, 0.9, 1.4, 6].map((moment) =>
      wideOf(at(moment)?.board?.edge ?? []),
    );
    for (const [i, wide] of wides.entries()) {
      assert.ok(wide >= (wides[i - 1] ?? 0) - 1e-6);
    }
    assert.ok(Math.abs((wides.at(-1) ?? 0) - BUBBLE.wide) < 1e-6);
  });

  it('stays through any silence for as long as the key is held', () => {
    for (const moment of [1, 5, 30]) assert.ok(at(moment)?.board);
  });

  it('pops when the key is let go, leaving what it said in the air', () => {
    const popped = at(1.05, 100);
    assert.ok(popped !== null);
    assert.equal(popped.board, null);
    assert.equal(popped.rim, null);
    assert.ok(popped.scraps.length > 10 && popped.ink.length > 0);
    const gone = at(3, 100);
    assert.deepEqual([gone?.scraps, gone?.ink], [[], []]);
  });

  it('was never there where nothing was said', () => {
    const silent = { ...press(100), signs: [], spoke: null };
    assert.equal(bubbleAt(silent, 0.5, { aside: 1 }), null);
  });

  it('is faced one way all over, on either side of the head', () => {
    for (const aside of [1, 0.4, 0, -1]) {
      const board = bubbleAt(press(null), 3, { aside })?.board;
      assert.ok(board);
      assert.ok(around(board.edge) < 0);
      for (const face of board.faces) assert.ok(around(face) > -1e-9);
    }
  });

  it('is on the other side of the head in a mirror, and swings over the crown', () => {
    const [right, over, left] = [
      middleAt({ aside: 1 }),
      middleAt({ aside: 0 }),
      middleAt({ aside: -1 }),
    ];
    assert.deepEqual(right, [-left[0], left[1]]);
    assert.ok(over[1] < right[1] - 0.3);
  });
});
