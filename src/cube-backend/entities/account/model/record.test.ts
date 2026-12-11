import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { admitting, EMPTY_RECORD, recordOf, retiring, rowOf } from './record';

const MINE = 'hash-of-my-key';
const HELD = { ...EMPTY_RECORD, current: MINE };

describe('admitting', () => {
  it('registers the first key offered to an empty record', () => {
    assert.deepEqual(admitting(EMPTY_RECORD, MINE), HELD);
  });

  it('admits the key the record holds, unchanged', () => {
    assert.equal(admitting(HELD, MINE), HELD);
  });

  it('refuses another key while the record holds one', () => {
    assert.equal(admitting(HELD, 'hash-of-another'), 'other');
  });

  it('refuses a retired key, even once the record holds none', () => {
    const forgotten = retiring(HELD);
    assert.equal(admitting(forgotten, MINE), 'retired');
    assert.deepEqual(admitting(forgotten, 'hash-of-a-new-key'), {
      ...forgotten,
      current: 'hash-of-a-new-key',
    });
  });

  it('refuses every key once the account is banned', () => {
    assert.equal(admitting({ ...HELD, banned: true }, MINE), 'banned');
    assert.equal(admitting({ ...EMPTY_RECORD, banned: true }, MINE), 'banned');
  });
});

describe('retiring', () => {
  it('moves the key the record holds to the retired ones', () => {
    assert.deepEqual(retiring(HELD), { ...EMPTY_RECORD, retired: [MINE] });
  });

  it('leaves a record holding no key as it is', () => {
    assert.equal(retiring(EMPTY_RECORD), EMPTY_RECORD);
  });
});

describe('rowOf and recordOf', () => {
  it('keep a record through its table row', () => {
    const record = { current: MINE, retired: ['old', 'older'], banned: true };
    assert.deepEqual(rowOf(record), {
      current: MINE,
      retired: '["old","older"]',
      banned: 1,
    });
    assert.deepEqual(recordOf(rowOf(record)), record);
    assert.deepEqual(recordOf(rowOf(EMPTY_RECORD)), EMPTY_RECORD);
  });
});
