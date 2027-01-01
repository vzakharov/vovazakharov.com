import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { presenceSchema } from './presence';

const pose = { room: '7/0/0', u: 0, v: 0, eyeAbove: 0, scale: 1, yaw: 0 };

describe('a body’s badge', () => {
  it('is heard, and passed over by a page built before it', () => {
    const said = { id: 'body', pose, badge: 'Mey Buzbof' };
    assert.deepEqual(presenceSchema.parse(said), said);
    const beforeSchema = presenceSchema.omit({ badge: true });
    assert.deepEqual(beforeSchema.parse(said), { id: 'body', pose });
  });

  it('may be missing', () => {
    assert.deepEqual(presenceSchema.parse({ id: 'body', pose }), {
      id: 'body',
      pose,
    });
  });
});
