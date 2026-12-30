import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { base64url, type Entry, shownId } from '@/cube/shared/backend-protocol';

import { grantingFor } from './grant-cubon';

/** A public ID whose name its first six bytes alone make. */
const idOf = (named: number, rest = 0): string =>
  base64url(new Uint8Array(32).fill(named, 0, 6).fill(rest, 6));

const [ANNA, BORIS, NAMESAKE] = [idOf(1), idOf(2), idOf(2, 9)];

const playerOf = (player: string, seq: number): Entry => ({
  seq,
  about: 'player',
  player,
  balance: 400,
  matchboxes: [],
});
const TWO = [playerOf(ANNA, 1), playerOf(BORIS, 2)];
const ONE = { count: '1', run: '77' };

describe('grantingFor', () => {
  it('finds its player by public ID, or by the name they are shown by, however it is typed', () => {
    const name = shownId(ANNA);
    for (const to of [ANNA, name, name.toLowerCase(), ` ${name} `])
      assert.deepEqual(grantingFor(TWO, { ...ONE, to }), {
        to: ANNA,
        cubons: ['77-0'],
      });
  });

  it('grants as many as are asked for, each named after the run', () => {
    const { cubons } = grantingFor(TWO, { ...ONE, to: BORIS, count: '3' });
    assert.deepEqual(cubons, ['77-0', '77-1', '77-2']);
    for (const count of ['0', '-1', '1.5', '21', 'many', ''])
      assert.throws(() => grantingFor(TWO, { ...ONE, to: BORIS, count }));
  });

  it('grants nothing to a name nobody has, or that several do', () => {
    const three = [...TWO, playerOf(NAMESAKE, 3)];
    const to = shownId(BORIS);
    assert.equal(shownId(NAMESAKE), to);
    assert.throws(() => grantingFor(three, { ...ONE, to }), {
      message: `Several are “${to}”; name one: ${BORIS}, ${NAMESAKE}`,
    });
    assert.equal(grantingFor(three, { ...ONE, to: NAMESAKE }).to, NAMESAKE);
    assert.throws(
      () => grantingFor(TWO, { ...ONE, to: NAMESAKE }),
      /signed in/,
    );
    assert.throws(
      () => grantingFor(TWO, { ...ONE, to: 'Nobody' }),
      /signed in/,
    );
  });
});
