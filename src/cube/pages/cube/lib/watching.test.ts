import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { roomKey } from '@/cube/entities/world';
import { arrivedOn } from '@/cube/features/player';

import { throughSlabs, watchedFrom } from './watching';

const deep = { ...arrivedOn(66), x: 2n ** 64n, y: 2n ** 64n };

describe('the rooms a page watches', () => {
  it('are those in sight, through a portal or not, and those about it', () => {
    const far = arrivedOn(7);
    const sight = arrivedOn(65);
    const watched = watchedFrom(
      deep,
      new Map([[roomKey(sight), sight]]),
      new Map([[roomKey(far), far]]),
    );
    assert.ok(watched.has(roomKey(far)));
    assert.ok(watched.has(roomKey(sight)));
    assert.ok(watched.has(roomKey({ ...deep, x: deep.x + 3n })));
    assert.ok(!watched.has(roomKey({ ...deep, x: deep.x + 4n })));
  });
  it('are watched on every floor, for what walks there is seen on any', () => {
    assert.deepEqual(
      [...watchedFrom(arrivedOn(1), new Map()).keys()],
      ['1/0/0'],
    );
  });
});

describe('the rooms a page hears through slabs', () => {
  it('are on the adjacent floors, leaving out those whose players are in sight', () => {
    const six = arrivedOn(6);
    const seven = arrivedOn(7);
    const eight = arrivedOn(8);
    assert.equal(throughSlabs(arrivedOn(5), new Map()).size, 0);
    const under = throughSlabs(six, new Map());
    assert.ok(under.has('7/1/1'));
    assert.ok(under.has('7/7/7'));
    assert.ok(!under.has('7/8/0'));
    assert.ok(!under.has('5/0/0'));
    const both = throughSlabs(seven, new Map([[roomKey(eight), eight]]));
    assert.ok(both.has('6/0/0'));
    assert.ok(!both.has('8/0/0'));
    assert.ok(both.has('8/1/1'));
    assert.ok(
      [...throughSlabs(deep, new Map()).values()].every(({ n }) => n === 65),
    );
  });
  it('keep a room seen through a hole from floor 6, whose players are not', () => {
    const seven = arrivedOn(7);
    const seen = new Map([[roomKey(seven), seven]]);
    assert.ok(throughSlabs(arrivedOn(6), seen).has(roomKey(seven)));
  });
});
