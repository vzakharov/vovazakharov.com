import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { rowsOf } from './sign-board';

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
});
