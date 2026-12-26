import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  awakeFor,
  dueAt,
  type Looking,
  MOST_AWAKE,
  MOST_SOUGHT,
  type Placing,
  soughtFrom,
} from './awake';

const LOOKING: Looking = { eye: [0, 0, 0], looks: [1, 0, 0] };
const NONE: ReadonlySet<string> = new Set();

/** A machine `off` ahead of the eye, facing it. */
const ahead = (id: string, off: number): Placing => ({
  id,
  centredAt: [off, 0, 0],
  faces: [-1, 0, 0],
});

const idsOf = (all: ReadonlyArray<{ id: string }>) => all.map(({ id }) => id);

describe('awakeFor', () => {
  it('takes the nearest first, and no more than there are pictures for', () => {
    const many = Array.from({ length: 30 }, (_, i) =>
      ahead(String(i), 3 - i * 0.05),
    );
    const awake = idsOf(awakeFor(many, LOOKING, NONE));
    assert.equal(awake.length, MOST_AWAKE);
    assert.equal(awake[0], '29');
  });

  it('leaves out a glass that faces away or is out of sight', () => {
    const away: Placing = { ...ahead('away', 1), faces: [1, 0, 0] };
    assert.deepEqual(awakeFor([away, ahead('far', 9)], LOOKING, NONE), []);
  });

  it('repaints a near one oftener than a far one, and one behind the eye never', () => {
    const behind: Placing = {
      id: 'behind',
      centredAt: [-0.5, 0, 0],
      faces: [1, 0, 0],
    };
    const rates = new Map(
      awakeFor(
        [ahead('near', 0.5), ahead('mid', 1.8), ahead('far', 3), behind],
        LOOKING,
        NONE,
      ).map(({ id, stays }) => [id, stays]),
    );
    assert.ok((rates.get('near') ?? 0) < (rates.get('mid') ?? 0));
    assert.equal(rates.get('far'), Infinity);
    assert.equal(rates.get('behind'), Infinity);
  });

  it('keeps one awake over another hardly nearer', () => {
    const row = Array.from({ length: MOST_AWAKE + 1 }, (_, i) =>
      ahead(String(i), 1 + i * 0.001),
    );
    const last = String(MOST_AWAKE);
    assert.ok(!idsOf(awakeFor(row, LOOKING, NONE)).includes(last));
    assert.ok(idsOf(awakeFor(row, LOOKING, new Set([last]))).includes(last));
  });
});

describe('soughtFrom', () => {
  it('has those awake first, and then the nearest, whichever way they face', () => {
    const away: Placing = { ...ahead('away', 0.5), faces: [1, 0, 0] };
    const machines = [ahead('far', 9), ahead('mid', 3), away, ahead('near', 1)];
    const awake = awakeFor(machines, LOOKING, NONE);
    const sought = idsOf(soughtFrom(machines, LOOKING, awake));
    assert.deepEqual(sought, ['near', 'mid', 'away', 'far']);
  });

  it('looks for no more than a walk of them', () => {
    const many = Array.from({ length: 200 }, (_, i) => ahead(String(i), i));
    assert.equal(soughtFrom(many, LOOKING, []).length, MOST_SOUGHT);
  });
});

describe('dueAt', () => {
  const awake = [
    { id: 'near', stays: 25 },
    { id: 'mid', stays: 100 },
    { id: 'still', stays: Infinity },
  ];

  it('has one never painted first, whatever its rate', () => {
    const painted = new Map([
      ['near', 0],
      ['mid', 0],
    ]);
    assert.deepEqual(dueAt(awake, painted, 60), ['still', 'near']);
  });

  it('has the longest overdue for its rate first', () => {
    const painted = new Map([
      ['near', 900],
      ['mid', 0],
      ['still', 0],
    ]);
    assert.deepEqual(dueAt(awake, painted, 1000), ['mid', 'near']);
  });
});
