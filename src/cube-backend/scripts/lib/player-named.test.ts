import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { base64url, type Entry, shownId } from '@/cube/shared/backend-protocol';

import { playerNamed } from './player-named';

/** A public ID whose name its first six bytes alone make. */
const idOf = (named: number, rest = 0): string =>
  base64url(new Uint8Array(32).fill(named, 0, 6).fill(rest, 6));

const [ANNA, BORIS, NAMESAKE] = [idOf(1), idOf(2), idOf(2, 9)];

const playerOf = (player: string): Entry => ({
  seq: 1,
  about: 'player',
  player,
  balance: 400,
  matchboxes: [],
});

const TWO = [playerOf(ANNA), playerOf(BORIS)];

describe('playerNamed', () => {
  it('finds a player by public ID, or by the name they are shown by, however it is typed', () => {
    const name = shownId(ANNA);
    for (const named of [ANNA, name, name.toLowerCase()])
      assert.equal(playerNamed(TWO, named), ANNA);
  });

  it('finds nobody by a name nobody has, or that several do', () => {
    const three = [...TWO, playerOf(NAMESAKE)];
    const name = shownId(BORIS);
    assert.equal(shownId(NAMESAKE), name);
    assert.throws(() => playerNamed(three, name), {
      message: `Several are “${name}”; name one: ${BORIS}, ${NAMESAKE}`,
    });
    assert.equal(playerNamed(three, NAMESAKE), NAMESAKE);
    for (const named of [NAMESAKE, 'Nobody'])
      assert.throws(() => playerNamed(TWO, named), /signed in/);
  });

  it('takes a player of two worlds for one', () => {
    assert.equal(playerNamed([...TWO, ...TWO], shownId(BORIS)), BORIS);
  });
});
