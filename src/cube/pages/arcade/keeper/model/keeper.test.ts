import assert from 'node:assert/strict';
import { afterEach, describe, it, mock } from 'node:test';

import { LANGUAGE_VERSION } from '@/arcade/entities/game';

import {
  ARCADE_KEY,
  type Entry,
  overlaid,
} from '@/cube/shared/backend-protocol';
import { shownId } from '@/cube/entities/player';
import { NOBODY_SIGNED_IN, toldFrom } from '@/cube/features/link';
import {
  clockHeld,
  playSaid,
  SAT_AT,
  worldOfSeats,
} from '@/cube/widgets/arcade-link/index.test-only';

import { keeperBy } from './keeper';

const ANNA = 'A'.repeat(43);
const SCORE = 1240;

type Visitor = { isSignedIn: boolean; isCaughtUp: boolean };

/** The arcade's keeper for a visitor who has just lost a play, Anna's score being on the table of its game there and in the cube. */
function kept({ isSignedIn, isCaughtUp }: Visitor) {
  const goOnBy = clockHeld();
  const { seats, said } = worldOfSeats();
  const { play, goOn } = playSaid();
  const { text } = play;
  const scored = (machine: string, seq: number, score: number): Entry => ({
    about: 'scores',
    machine,
    text,
    version: LANGUAGE_VERSION,
    seq,
    best: [{ player: ANNA, score, seed: seq }],
  });
  const told = {
    ...toldFrom(
      overlaid(new Map(), [
        scored(ARCADE_KEY, 1, SCORE),
        scored(SAT_AT, 2, SCORE * 2),
      ]),
    ),
    isCaughtUp,
  };
  const keeper = keeperBy({
    ...NOBODY_SIGNED_IN,
    ...seats,
    isSignedIn: () => isSignedIn,
    told: () => told,
  });
  const lost = {
    ...play,
    isLost: () => true,
    standing: () => ({ score: SCORE }),
  };
  return { keeper, said, lost, goOn, goOnBy };
}

const PLAYER = { isSignedIn: true, isCaughtUp: true };
const KEPT_OUT = { isSignedIn: true, isCaughtUp: false };
const NOBODY = { isSignedIn: false, isCaughtUp: true };

describe('who keeps the arcade’s scores', () => {
  afterEach(() => {
    mock.restoreAll();
  });

  it('has the table of a sentence there, and none of the cube’s, for everybody', () => {
    for (const visitor of [PLAYER, KEPT_OUT, NOBODY]) {
      const { keeper, lost } = kept(visitor);
      const table = [{ who: shownId(ANNA), score: SCORE }];
      assert.deepEqual(keeper.kept(lost), table);
      assert.deepEqual(keeper.kept({ text: 'another' }), []);
    }
  });

  it('offers to keep the score of a player let in', () => {
    const { keeper, lost } = kept(PLAYER);
    assert.ok(keeper.isNamed());
    assert.equal(keeper.offer(lost)?.asks, 'KEEP IT FOR 9 CUBLES?');
  });

  it('tells the world of a player’s play as had in no room', () => {
    const { keeper, said, lost, goOn, goOnBy } = kept(PLAYER);
    const { seed, text } = lost;
    keeper.hear(lost);
    goOn(12, 5);
    goOnBy(200);
    keeper.hear(lost);
    assert.deepEqual(said(), [
      { seat: 'take', machine: ARCADE_KEY },
      { seat: 'coin', seed, text },
      { seat: 'press', presses: [5], until: 12 },
    ]);
  });

  it('leaves a player whom the world has not let in with a score of their own', () => {
    const { keeper, lost } = kept(KEPT_OUT);
    assert.ok(!keeper.isNamed());
    assert.equal(keeper.offer(lost), null);
  });

  it('tells nothing of whoever is signed out, and asks them to sign in', () => {
    const { keeper, said, lost } = kept(NOBODY);
    assert.ok(!keeper.isNamed());
    keeper.hear(lost);
    assert.deepEqual(said(), []);
    assert.deepEqual(keeper.offer(lost), {
      asks: 'SIGN IN TO KEEP A SCORE',
      record: null,
    });
  });
});
