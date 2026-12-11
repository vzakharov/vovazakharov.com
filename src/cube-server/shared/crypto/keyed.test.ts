import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { base64url } from '@/cube/shared/server-protocol';

import { bytesOf, digest, keyed } from './keyed';

const SUB = '110169484474386276334';
const KEY = new Uint8Array(32).fill(7);

describe('keyed', () => {
  it('is HMAC-SHA-256 over the length-framed label and parts', async () => {
    // Worked out apart, with node:crypto's HMAC over the same framing.
    assert.equal(
      await keyed('secret', 'id', SUB, KEY),
      'ZwkEyhY94AE1tAkpsGpSotxUlGYA4yYU2le_KmIZ1hw',
    );
  });

  it('gives different labels different keys for the same parts', async () => {
    assert.notEqual(
      await keyed('secret', 'id', SUB),
      await keyed('secret', 'acct', SUB),
    );
  });

  it('frames parts so that moving bytes between them changes the key', async () => {
    assert.notEqual(
      await keyed('secret', 'id', 'ab', 'c'),
      await keyed('secret', 'id', 'a', 'bc'),
    );
  });
});

describe('digest', () => {
  it('is SHA-256 in base64url', async () => {
    assert.equal(
      await digest(KEY),
      'S7Bvjk46dxXSAdVz0KpCN2LlXavWGiwCJ4-lbMbSlOA',
    );
  });
});

describe('base64url', () => {
  it('round-trips through bytesOf', () => {
    const bytes = Uint8Array.from({ length: 33 }, (_, index) => index * 7);
    assert.deepEqual(bytesOf(base64url(bytes)), bytes);
  });

  it('refuses text outside the alphabet', () => {
    assert.throws(() => bytesOf('a+b/'));
  });
});
