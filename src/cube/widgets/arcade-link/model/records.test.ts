import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { setImmediate } from 'node:timers/promises';

import { LISTED, ranked } from '@/arcade/shared/scores';
import { LANGUAGE_VERSION } from '@/arcade/entities/game';

import {
  type Asked,
  type Denial,
  LONGEST_PLAY,
  MOST_KEPT,
  overlaid,
  type Recorded,
  SCORE_PRICE,
  shownId,
} from '@/cube/shared/backend-protocol';
import { purseOf } from '@/cube/entities/ledger';
import { NOBODY_SIGNED_IN, toldFrom } from '@/cube/features/link';

import { playSaid, SAT_AT } from './fake-seats';
import type { Playing } from './playing';
import { recordsOf } from './records';

const ANNA = 'A'.repeat(43);
const BORIS = 'B'.repeat(43);

const SCORE = 1240;

const HERE = { room: '3/1/1', u: 0.5, v: 0.5, eyeAbove: 0.2, scale: 1, yaw: 0 };

type Player = {
  balance?: number;
  isNobody?: boolean;
  /** Whether a death waits for them in the cube. */
  isDead?: boolean;
  /** What the world answers; `lost` for nothing. */
  answer?: Denial | null | 'lost';
  /** The scores on the machine before, by Boris. */
  before?: readonly number[];
};

/** Anna, with `balance`, who has just lost a play worth `SCORE`. */
function lost({
  balance = SCORE_PRICE,
  isNobody = false,
  isDead = false,
  answer = null,
  before = [],
}: Player = {}) {
  const asked: Asked[] = [];
  const { play } = playSaid();
  const { seed, text } = play;
  const theirs = before.map((score, nth) => ({
    player: BORIS,
    score,
    seed: seed + nth + 1,
  }));
  /** What the world tells once the machine has `best` on it. */
  const tellingOf = (best: Recorded[], seq: number) => {
    const of = { machine: SAT_AT, text, version: LANGUAGE_VERSION };
    return toldFrom(
      overlaid(new Map(), [{ about: 'scores', ...of, seq, best }]),
    );
  };
  let told = tellingOf(theirs, 1);
  const records = recordsOf({
    ...NOBODY_SIGNED_IN,
    told: () => told,
    isSignedIn: () => !isNobody,
    purse: () => ({ ...purseOf(new Map(), ANNA), balance }),
    death: () => (isDead ? { pose: HERE, by: HERE, at: 5 } : null),
    ask: async (command) => {
      asked.push(command);
      await setImmediate();
      if (answer === 'lost') throw new Error('Out of reach');
      if (answer !== null || command.do !== 'record') return answer;
      const mine = { seed, player: ANNA, score: SCORE };
      told = tellingOf(ranked([...theirs, mine]), 2);
      return null;
    },
  });
  const over: Playing = { ...play, standing: () => ({ score: SCORE }) };
  return { records, over, asked, offered: records.offer(SAT_AT, over) };
}

describe('the score of a play', () => {
  it('is asked about with its price, and then on the table under its player’s name', async () => {
    const { asked, offered, records, over } = lost({ before: [2000, SCORE] });
    assert.equal(offered?.asks, `KEEP IT FOR ${String(SCORE_PRICE)} CUBLES?`);
    const outcome = await offered.record?.();
    assert.deepEqual(asked, [{ do: 'record' }]);
    const [anna, boris] = [ANNA, BORIS].map((id) => shownId(id));
    const scores = [
      { who: boris, score: 2000 },
      { who: boris, score: SCORE },
      { who: anna, score: SCORE },
    ];
    // Their own row, and not another's worth as much.
    assert.deepEqual(outcome, { scores, own: 2 });
    assert.deepEqual(records.at(SAT_AT, over), scores);
    assert.deepEqual(records.at('10/4.5/1', over), []);
    assert.deepEqual(records.at(SAT_AT, { text: 'another' }), []);
  });

  it('is not charged for to whoever cannot pay, is nobody or is dead', () => {
    assert.deepEqual(lost({ balance: SCORE_PRICE - 1 }).offered, {
      asks: 'IT TAKES 9 CUBLES TO KEEP IT',
      record: null,
    });
    assert.deepEqual(lost({ isNobody: true }).offered, {
      asks: 'SIGN IN TO KEEP A SCORE',
      record: null,
    });
    assert.deepEqual(lost({ isDead: true }).offered, {
      asks: 'YOU ARE DEAD IN THE CUBE',
      record: null,
    });
  });

  it('is not asked about where it has no place', () => {
    const better = Array.from({ length: LISTED }, () => SCORE);
    assert.equal(lost({ before: better }).offered, null);
    const { records, over } = lost();
    const worthless: Playing = { ...over, standing: () => ({ score: 0 }) };
    assert.equal(records.offer(SAT_AT, worthless), null);
  });

  it('is asked about up to the longest play the world keeps, and of none longer', () => {
    const { records, over } = lost();
    const isOffered = (ticks: number, pressed: number): boolean => {
      const presses = Array.from({ length: pressed }, () => 32);
      const play: Playing = { ...over, presses, ticks: () => ticks };
      return records.offer(SAT_AT, play) !== null;
    };
    assert.ok(isOffered(LONGEST_PLAY - 1, MOST_KEPT));
    assert.ok(!isOffered(LONGEST_PLAY, 0));
    assert.ok(!isOffered(0, MOST_KEPT + 1));
  });

  it('says why the world would not have it', async () => {
    const { offered } = lost({ answer: 'no-place' });
    assert.equal(await offered?.record?.(), 'BETTER SCORES CAME FIRST');
  });

  it('may be tried again where the world was not there, or has lost the play', async () => {
    const tries = [lost({ answer: 'lost' }), lost({ answer: 'nothing-there' })];
    await Promise.all(
      tries.map(async ({ offered }) =>
        assert.rejects(async () => offered?.record?.()),
      ),
    );
  });
});
