import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { isPuddle } from './puddle';

describe('isPuddle', () => {
  it('leaves most of a bed dry, and a walk along it not without water', () => {
    const wet = Array.from({ length: 320 }, (_, east) =>
      Array.from({ length: 320 }, (__, south) => isPuddle(east, south)),
    ).flat();
    const share = wet.filter(Boolean).length / wet.length;
    assert.ok(share > 0.05 && share < 0.2, String(share));
  });
});
