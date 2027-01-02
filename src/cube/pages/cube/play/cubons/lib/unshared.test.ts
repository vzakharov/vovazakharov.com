import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { unshared } from './unshared';

describe('unshared', () => {
  it('leaves out the cubons marked as shared, and the rest in their order', () => {
    const first = { id: 'run-0', passed: 0 };
    const last = { id: 'run-2', passed: 1 };
    const marked = { id: 'run-1', passed: 0, isShared: true };
    assert.deepEqual(unshared([first, marked, last]), [first, last]);
    assert.deepEqual(unshared([marked]), []);
  });
});
