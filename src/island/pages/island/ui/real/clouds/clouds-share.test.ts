import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { cloudsShare, shareInForce, startingShare } from './clouds-share';

describe('startingShare', () => {
  it('marches whole under play and a sixteenth on the live page', () => {
    assert.equal(startingShare('?play'), 1);
    assert.equal(startingShare(''), 4);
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

describe('shareInForce', () => {
  it('reads the share off the console while one is up', () => {
    assert.equal(shareInForce(globalThis), null);
    const share = cloudsShare('?clouds=2');
    assert.equal(shareInForce(globalThis), 2);
    share.dispose();
    assert.equal(shareInForce(globalThis), null);
  });
});
