import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { callingOf, MOST_CALLING, type Within } from './calling';

const at = (id: string, sidesOff: number, walls = 0): Within => ({
  id,
  reach: { position: [sidesOff, 0, 0], sidesOff, walls },
});
const ids = (all: ReadonlyArray<{ id: string }>) => all.map(({ id }) => id);

describe('which machines call out', () => {
  it('the nearest machines call, and no more of them than can be told apart', () => {
    const row = Array.from({ length: 9 }, (_, n) =>
      at(String(n), 1.5 - n / 10),
    );
    const calling = callingOf(row, new Set(), null);
    assert.equal(calling.length, MOST_CALLING);
    assert.deepEqual(ids(calling), ['8', '7', '6', '5']);
  });

  it('one out of earshot is not among them, and a wall takes from one that is', () => {
    const calling = callingOf([at('far', 9), at('near', 1)], new Set(), null);
    assert.deepEqual(ids(calling), ['near']);
    const [open] = calling;
    const [walled] = callingOf([at('near', 1, 1)], new Set(), null);
    assert.ok((walled?.loudness ?? 0) < (open?.loudness ?? 0));
  });

  it('one already calling is not taken over by another a step nearer', () => {
    const row = [0.5, 0.51, 0.52, 0.53, 0.54].map((off, n) =>
      at(String(n), off),
    );
    const calling = callingOf(row, new Set(['4']), null);
    assert.ok(ids(calling).includes('4'));
  });

  it('whoever plays hears their own machine only by its play, and the rest hushed', () => {
    const row = [at('mine', 0.2), at('other', 0.6)];
    const [other, ...rest] = callingOf(row, new Set(['mine']), 'mine');
    assert.equal(rest.length, 0);
    assert.equal(other?.id, 'other');
    const [heard] = callingOf([at('other', 0.6)], new Set(), null);
    assert.ok(other.loudness < (heard?.loudness ?? 0) / 2);
  });
});
