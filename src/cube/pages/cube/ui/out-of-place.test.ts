import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { LastPlace } from '@/cube/shared/backend-protocol';
import { roomKey } from '@/cube/entities/world';
import { toldFrom } from '@/cube/features/link';

import type { Start } from '../lib/start';
import { outOfPlace } from './out-of-place';

const INSIDE: LastPlace = {
  room: '20/3/3',
  u: 0.31,
  v: 0.72,
  yaw: 2,
  eyeAbove: 0.2,
  scale: 1,
};

/** A walk begun out on the island, before the world or once it `hasHadItsSay` on where its player left: `told` is what it says from then on, `wentOn` where the walk was taken. */
function begun(ashore: Start['ashore'], hasHadItsSay = false) {
  const told: { left: LastPlace | null } = { left: null };
  const wentOn: string[] = [];
  const island = outOfPlace(
    { ashore, isUntold: !hasHadItsSay },
    () => ({ ...toldFrom(new Map()), ...told }),
    ({ pose, isArrival }) => {
      wentOn.push(isArrival ? 'an arrival' : roomKey(pose));
    },
  );
  return { told, wentOn, ...island };
}

describe('a body out on the island', () => {
  it('has no place there till it first wakes', () => {
    const { frame, awoke } = begun('asleep');
    assert.equal(frame(false), false);
    awoke();
    assert.equal(frame(false), true);
  });

  it('has one there from the start, awake or back from a death', () => {
    assert.equal(begun('awake').frame(false), true);
    assert.equal(begun('asleep', true).frame(false), true);
  });

  it('goes on, once and untaxed, from where in the cube the world comes to say its player left', () => {
    for (const ashore of ['asleep', 'awake'] as const) {
      const { told, wentOn, frame } = begun(ashore);
      frame(false);
      assert.deepEqual(wentOn, []);
      told.left = INSIDE;
      assert.equal(frame(false), false);
      assert.equal(frame(false), false);
      assert.deepEqual(wentOn, ['20/3/3']);
    }
  });

  it('stays where it has walked out to from the cube', () => {
    const { told, wentOn, frame } = begun('awake');
    frame(true);
    told.left = INSIDE;
    assert.equal(frame(true), true);
    assert.deepEqual(wentOn, []);
  });

  it('stays where the world says its player left, or where it began after the world had its say', () => {
    const onIsland = begun('awake');
    onIsland.told.left = 'ashore';
    onIsland.frame(false);
    const risen = begun('asleep', true);
    for (const { told, frame, wentOn } of [onIsland, risen]) {
      told.left = INSIDE;
      assert.equal(frame(false), true);
      assert.deepEqual(wentOn, []);
    }
  });
});
