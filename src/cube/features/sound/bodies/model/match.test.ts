import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { MATCH_BURNS_FOR } from '@/cube/shared/backend-protocol';

import { flameAt } from './match';

describe('flameAt', () => {
  it('comes up as the flare dies, holds, and sinks before the match is spent', () => {
    assert.equal(flameAt(0.2), 0);
    assert.equal(flameAt(2), 1);
    assert.equal(flameAt(MATCH_BURNS_FOR - 4), 1);
    assert.ok(flameAt(MATCH_BURNS_FOR - 0.5) < 0.7);
    assert.ok(flameAt(MATCH_BURNS_FOR) > 0);
  });
});
