import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Change } from '@/cube/shared/backend-protocol';

import { altered, UNALTERED } from './altered';

const MOUNT = {
  at: { u: 1, v: 0.5 },
  facing: { u: -1, v: 0 },
  onPost: false,
};

const LOG: readonly Change[] = [
  { seq: 1, what: 'taken', room: '9/1/2' },
  { seq: 2, what: 'sold', room: '9/1/2', mount: MOUNT },
  { seq: 3, what: 'gone', room: '20/7/7' },
  { seq: 4, what: 'gone', room: '20/8/7' },
  { seq: 5, what: 'settled', room: '20/7/7', beat: 41 },
];

describe('altered', () => {
  it('folds each kind of change into its own part', () => {
    assert.deepEqual(altered(UNALTERED, LOG), {
      seq: 5,
      taken: new Set(['9/1/2']),
      sold: new Map([['9/1/2', MOUNT]]),
      mannequins: new Map([
        ['20/7/7', 41],
        ['20/8/7', null],
      ]),
    });
  });

  it('answers the same however the log is cut, overlaps included', () => {
    const whole = altered(UNALTERED, LOG);
    for (let cut = 0; cut <= LOG.length; cut += 1) {
      const baked = altered(UNALTERED, LOG.slice(0, cut));
      assert.deepEqual(altered(baked, LOG), whole);
    }
  });

  it('is the world it was given where nothing is new', () => {
    const world = altered(UNALTERED, LOG);
    assert.equal(altered(world, LOG), world);
    assert.equal(altered(world, []), world);
  });

  it('lets a settled mannequin be set alight again', () => {
    const again = altered(altered(UNALTERED, LOG), [
      { seq: 6, what: 'gone', room: '20/7/7' },
    ]);
    assert.equal(again.mannequins.get('20/7/7'), null);
  });
});
