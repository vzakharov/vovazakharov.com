import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { themeOf } from '@/cube/entities/theme';
import { METRO_FLOOR } from '@/cube/entities/world/index.test-only';

describe("the metro's floor", () => {
  it('looks like a platform', () => {
    assert.equal(themeOf(METRO_FLOOR).name, 'Platform');
  });
});
