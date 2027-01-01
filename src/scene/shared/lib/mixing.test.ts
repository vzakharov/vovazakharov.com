import assert from 'node:assert/strict';
import { it } from 'node:test';

import { lerp } from './ease';
import { layered, mixing } from './mixing';

it('blends each named field, the rest being the second one’s', () => {
  const between = mixing(['u', 'v'], lerp);
  const from = { u: 0, v: 1, room: 'one' };
  const to = { u: 1, v: 3, room: 'two' };
  assert.deepEqual(between(from, to, 0.5), { u: 0.5, v: 2, room: 'two' });
  assert.deepEqual(between(from, to, 1), to);
  assert.deepEqual(from, { u: 0, v: 1, room: 'one' });
});

it('lays some of a whole over it, each in turn and by its share', () => {
  const between = mixing(['u', 'v'], lerp);
  const whole = { u: 0, v: 0 };
  const over = [1, { u: 2 }] as const;
  const half = [0.5, { u: 4, v: 4 }] as const;
  assert.deepEqual(layered(whole, [over, half], between), { u: 3, v: 2 });
  assert.equal(layered(whole, [[0, { u: 2 }]], between), whole);
});
