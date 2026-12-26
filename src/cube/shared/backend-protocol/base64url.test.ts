import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { base64url, base64urlBytes, digest, random32 } from './base64url';
import { bytes32Schema } from './wire';

describe('base64url', () => {
  it('round-trips through base64urlBytes', () => {
    const bytes = Uint8Array.from({ length: 33 }, (_, index) => index * 7);
    assert.deepEqual(base64urlBytes(base64url(bytes)), bytes);
  });

  it('refuses text outside the alphabet', () => {
    assert.throws(() => base64urlBytes('a+b/'));
  });
});

describe('random32', () => {
  it('is 32 bytes in base64url, new each time', () => {
    const made = random32();
    assert.ok(bytes32Schema.safeParse(made).success);
    assert.notEqual(random32(), made);
  });
});

describe('digest', () => {
  it('is SHA-256 in base64url', async () => {
    assert.equal(
      await digest(new Uint8Array(32).fill(7)),
      'S7Bvjk46dxXSAdVz0KpCN2LlXavWGiwCJ4-lbMbSlOA',
    );
  });
});
