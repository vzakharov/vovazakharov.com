import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { smoothstep } from './geometry';

describe('smoothstep', () => {
  it('runs 0 to 1 across its ramp and clamps outside it', () => {
    assert.equal(smoothstep(2, 6, 0), 0);
    assert.equal(smoothstep(2, 6, 2), 0);
    assert.equal(smoothstep(2, 6, 4), 0.5);
    assert.equal(smoothstep(2, 6, 6), 1);
    assert.equal(smoothstep(2, 6, 8), 1);
  });
});
