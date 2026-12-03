import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { subsidence } from './circulation';

describe('subsidence', () => {
  it('peaks under the subtropical highs in both hemispheres', () => {
    assert.ok(subsidence(25, 0, 0, 0) > 0.99);
    assert.ok(subsidence(-25, 0, 0, 0) > 0.99);
    assert.ok(subsidence(0, 0, 0, 0) < 0.01);
    assert.ok(subsidence(55, 0, 0, 0) < 0.01);
  });

  it('weakens in summer and on a basin west side', () => {
    assert.ok(subsidence(25, 1, 0, 0) < subsidence(25, -1, 0, 0));
    assert.ok(subsidence(25, 0, -1, 0) < subsidence(25, 0, 1, 0));
  });
});
