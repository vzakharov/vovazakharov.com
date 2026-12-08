import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { startingShare } from './clouds-share';

describe('startingShare', () => {
  it('marches whole under play and at the live share elsewhere', () => {
    assert.equal(startingShare('?play'), 1);
    assert.equal(startingShare(''), 2);
  });

  it('takes the URL share over either', () => {
    assert.equal(startingShare('?play&clouds=4'), 4);
    assert.equal(startingShare('?clouds=1'), 1);
  });

  it('refuses a share it cannot march at', () => {
    assert.throws(() => startingShare('?clouds=5'));
    assert.throws(() => startingShare('?clouds=two'));
  });
});
