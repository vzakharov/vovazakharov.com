import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { roomAt, roomKey } from './room';

describe('roomAt', () => {
  it('is the room its key names, however far out', () => {
    const room = { n: 70, x: 2n ** 65n + 1n, y: 0n };
    assert.deepEqual(roomAt(roomKey(room)), room);
  });

  it('refuses what is no key', () => {
    assert.throws(() => roomAt('3/4'), /Not a room's key/);
  });
});
