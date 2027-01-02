import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { type Entry, shownId } from '@/cube/shared/backend-protocol';

import { grantingFor } from './grant-cubon';

const ANNA = 'a'.repeat(43);
const PLAYERS: readonly Entry[] = [
  { seq: 1, about: 'player', player: ANNA, balance: 400, matchboxes: [] },
];
const ONE = { count: '1', run: '77' };

describe('grantingFor', () => {
  it('grants to whoever is named, whatever space is typed around the name', () => {
    for (const to of [ANNA, ` ${shownId(ANNA)} `])
      assert.deepEqual(grantingFor(PLAYERS, { ...ONE, to }), {
        to: ANNA,
        cubons: ['77-0'],
      });
  });

  it('grants as many as are asked for, each named after the run', () => {
    const { cubons } = grantingFor(PLAYERS, { ...ONE, to: ANNA, count: '3' });
    assert.deepEqual(cubons, ['77-0', '77-1', '77-2']);
    for (const count of ['0', '-1', '1.5', '21', 'many', ''])
      assert.throws(() => grantingFor(PLAYERS, { ...ONE, to: ANNA, count }));
  });
});
