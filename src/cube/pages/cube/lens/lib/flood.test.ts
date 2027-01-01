import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { sidesBy } from '@/cube/shared/lib/sides';
import { CORNERS } from '@/cube/entities/world';

import { inside } from '../../creatures/index.test-only';
import { floodFrom } from './flood';

const room = { n: 9, x: 40n, y: 40n };
const flooded = { setting: inside(room), waterline: 0.3, dye: 0xff_ff_ff };

/** The bits for a room whose corners are cut off where `isCut` says so. */
function bitsFor(isCut: (nth: number) => boolean): number | undefined {
  const setting = { ...flooded.setting, cuts: sidesBy(isCut) };
  return floodFrom(room, { ...flooded, setting })?.cuts;
}

describe('the water standing in a room, as the shaders take it', () => {
  it('is none where none stands', () => {
    assert.equal(floodFrom(room, null), null);
  });

  it('is told in the frame of the room it is seen from', () => {
    const here = floodFrom(room, flooded);
    assert.ok(here);
    assert.deepEqual(here.northWest, [0, 0, 0]);
    assert.equal(here.floorSide, 1);
    assert.equal(here.waterline, 0.3);
    assert.deepEqual(here.dyeLight, [1, 1, 1]);
    const west = floodFrom({ ...room, x: 39n }, flooded);
    assert.deepEqual(west?.northWest, [1, 0, 0]);
  });

  it('has a bit of its own for every corner a wall cuts off', () => {
    assert.equal(
      bitsFor(() => false),
      0,
    );
    for (const nth of CORNERS.keys()) {
      assert.equal(
        bitsFor((other) => other === nth),
        2 ** nth,
      );
    }
    assert.equal(
      bitsFor(() => true),
      2 ** CORNERS.length - 1,
    );
  });
});
