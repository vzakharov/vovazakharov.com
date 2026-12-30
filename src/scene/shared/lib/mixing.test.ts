import assert from 'node:assert/strict';
import { it } from 'node:test';

import { lerp } from './ease';
import { mixing } from './mixing';

it('blends each named field, the rest being the second one’s', () => {
  const between = mixing(['u', 'v'], lerp);
  const from = { u: 0, v: 1, room: 'one' };
  const to = { u: 1, v: 3, room: 'two' };
  assert.deepEqual(between(from, to, 0.5), { u: 0.5, v: 2, room: 'two' });
  assert.deepEqual(between(from, to, 1), to);
  assert.deepEqual(from, { u: 0, v: 1, room: 'one' });
});
