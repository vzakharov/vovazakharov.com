import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { PRESENCE } from './presence';

const pose = { room: '7/0/0', u: 0, v: 0, eyeAbove: 0, scale: 1, yaw: 0 };

describe('a body’s badge', () => {
  it('is heard, and passed over by a page built before it', () => {
    const said = { id: 'body', pose, badge: 'Mey Buzbof' };
    assert.deepEqual(PRESENCE.parse(said), said);
    const before = PRESENCE.omit({ badge: true });
    assert.deepEqual(before.parse(said), { id: 'body', pose });
  });

  it('may be missing', () => {
    assert.deepEqual(PRESENCE.parse({ id: 'body', pose }), {
      id: 'body',
      pose,
    });
  });
});
