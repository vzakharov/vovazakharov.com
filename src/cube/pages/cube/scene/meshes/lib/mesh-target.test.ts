import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { arrivedOn, roomKey, type Stride } from '@/cube/entities/world';

import { targetOf } from './mesh-target';

const pose = arrivedOn(20);
const AT = {
  pose,
  generation: 0,
  ajar: null,
  leadsAway: false,
  stride: null,
};
const keyOf = (looking: Partial<Parameters<typeof targetOf>[0]>): string =>
  targetOf({ ...AT, ...looking }).key;

const stride: Stride = {
  key: '7 1 42',
  begins: { ...pose, x: pose.x + 3n },
  past: [],
  onward: [],
};
const door = { ...pose, isEast: true, angle: 1, toward: 1 as const };

describe('what a mesh is built for', () => {
  it('is the room of the eye, wherever in it that is', () => {
    assert.equal(keyOf({ pose: { ...pose, u: 0.1, yaw: 2 } }), keyOf({}));
    assert.notEqual(keyOf({ pose: { ...pose, x: pose.x + 1n } }), keyOf({}));
  });

  it('is another once the world has changed, or a door is seen open', () => {
    const keys = [
      keyOf({}),
      keyOf({ generation: 1 }),
      keyOf({ ajar: door }),
      keyOf({ ajar: door, leadsAway: true }),
    ];
    assert.equal(new Set(keys).size, keys.length);
  });

  it('is the whole stride of whoever rides, in the frame of where that begins', () => {
    const later = { ...pose, x: pose.x + 5n };
    assert.equal(keyOf({ stride, pose: later }), keyOf({ stride }));
    assert.equal(
      roomKey(targetOf({ ...AT, stride }).pose),
      roomKey(stride.begins),
    );
  });

  it('is the room again for an eye that sees a door open', () => {
    const target = targetOf({ ...AT, stride, ajar: door });
    assert.equal(target.stride, null);
    assert.equal(target.key, keyOf({ ajar: door }));
  });
});
