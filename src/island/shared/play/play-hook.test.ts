import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { isFine, LOOKS, nextLook, THREE_LOOKS } from './play-hook';

describe('nextLook', () => {
  it('steps through every look and back to plain', () => {
    assert.deepEqual(
      LOOKS.map((look) => nextLook(look)),
      ['swift', 'fine', 'real', 'plain'],
    );
  });

  it('steps only through the looks offered', () => {
    assert.deepEqual(
      THREE_LOOKS.map((look) => nextLook(look, THREE_LOOKS)),
      ['swift', 'fine', 'plain'],
    );
  });
});

describe('isFine', () => {
  it('holds for every look but plain', () => {
    assert.deepEqual(
      THREE_LOOKS.map((look) => isFine(look)),
      [false, true, true],
    );
  });
});
