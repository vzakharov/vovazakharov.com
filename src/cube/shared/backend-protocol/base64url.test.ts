import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { base64url, base64urlBytes } from './base64url';

describe('base64url', () => {
  it('round-trips through base64urlBytes', () => {
    const bytes = Uint8Array.from({ length: 33 }, (_, index) => index * 7);
    assert.deepEqual(base64urlBytes(base64url(bytes)), bytes);
  });

  it('refuses text outside the alphabet', () => {
    assert.throws(() => base64urlBytes('a+b/'));
  });
});
