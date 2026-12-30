import assert from 'node:assert/strict';
import { it } from 'node:test';

import { yawBetween } from './turn';

it('turns the shorter way round', () => {
  assert.ok(Math.abs(yawBetween(3, -3, 0.5) - Math.PI) < 1e-9);
  assert.ok(Math.abs(yawBetween(0, 1, 0.25) - 0.25) < 1e-9);
});
