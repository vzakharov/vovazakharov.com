import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { calledAs, rowsOf } from './room-called';

describe('calledAs', () => {
  it('is the number said aloud, or in figures', () => {
    const room = { n: 2, x: 1n, y: 1n };
    assert.equal(calledAs(room), 'baf');
    assert.equal(calledAs(room, 'numbers'), '#3');
  });
});

describe('rowsOf', () => {
  it('leaves a short name in one row', () => {
    assert.deepEqual(rowsOf('ROOM MOTHER-FUCKER'), ['ROOM MOTHER-FUCKER']);
  });

  it('breaks the longest name after its hyphens', () => {
    assert.deepEqual(rowsOf('ROOM COKFAK-ZUXXUG-YEQTUQ-REPNAR-ZEMZID-CAHTIW'), [
      'ROOM COKFAK-ZUXXUG-',
      'YEQTUQ-REPNAR-',
      'ZEMZID-CAHTIW',
    ]);
  });

  it('breaks the longest number evenly', () => {
    assert.deepEqual(rowsOf(`ROOM #${'7'.repeat(39)}`), [
      `ROOM #${'7'.repeat(9)}`,
      '7'.repeat(15),
      '7'.repeat(15),
    ]);
  });
});
