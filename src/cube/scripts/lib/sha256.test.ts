import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { describe, it } from 'node:test';

import { sha256 } from './sha256';

describe('sha256', () => {
  it('is what the browser makes of as many bytes', () => {
    for (const length of [0, 1, 55, 56, 63, 64, 65, 119, 120, 1000]) {
      const bytes = Uint8Array.from(
        { length },
        (_, at) => (at * 151 + 7) % 256,
      );
      assert.equal(
        Buffer.from(sha256(bytes)).toString('hex'),
        createHash('sha256').update(bytes).digest('hex'),
      );
    }
  });
});
