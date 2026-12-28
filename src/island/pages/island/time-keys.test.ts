import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { PAUSE, SCRUBS } from '@/island/features/clock/index.test-only';
import { EYE_KEYS } from '@/island/features/eye/index.test-only';

import { DIAGNOSTICS_KEY, FRAME_RATE_KEY } from './page/index.test-only';

describe('time keys', () => {
  it('take no key the eye holds', () => {
    for (const code of [...Object.keys(SCRUBS), PAUSE]) {
      assert.ok(!EYE_KEYS.has(code), code);
    }
  });
});

describe('diagnostics keys', () => {
  it('are distinct from one another and the eye and clock keys', () => {
    assert.notEqual(FRAME_RATE_KEY, DIAGNOSTICS_KEY);
    for (const code of [DIAGNOSTICS_KEY, FRAME_RATE_KEY]) {
      assert.ok(!EYE_KEYS.has(code), code);
      assert.ok(![...Object.keys(SCRUBS), PAUSE].includes(code), code);
    }
  });
});
