import assert from 'node:assert/strict';
import { describe, it, type TestContext } from 'node:test';
import { setImmediate } from 'node:timers/promises';

import {
  completeScript,
  outcomeOf,
  readScript,
  type Replay,
  spellScript,
} from '@/arcade/entities/game';

import { followingOf } from './following';

/** The game played here, as the grammar spells it. */
const TEXT = ((): string => {
  const script = completeScript(
    readScript('hunt by shoot against hunters as walk in open #3'),
  );
  assert.ok('acts' in script);
  return spellScript(script);
})();

/** A press of something else every seven ticks. */
const PRESSES = Array.from({ length: 200 }, (_, nth) => 7 * 32 + (nth % 31));

const HOUR = 60 * 60 * 30;

const replayOf = (seed: number, ticks: number): Replay => ({
  text: TEXT,
  seed,
  presses: PRESSES,
  ticks,
});

/** What follows plays, on a clock that goes on by a go at a time. */
function stood(t: TestContext) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const follow = followingOf();
  return {
    follow,
    /** Has it run as many goes, and answers with whether `answer` has come by then. */
    go: async (goes: number, answer: Promise<unknown>): Promise<boolean> => {
      let isCome = false;
      const come = answer.then(() => {
        isCome = true;
      });
      for (let nth = 0; nth < goes; nth += 1) t.mock.timers.tick(50);
      await Promise.race([come, setImmediate()]);
      return isCome;
    },
  };
}

describe('followingOf', () => {
  it('has a play come to what it comes to when it is run at once', async (t) => {
    const { follow, go } = stood(t);
    const { press, outcome } = follow({ text: TEXT, seed: 5 });
    press({ presses: PRESSES.slice(0, 50), until: 100 });
    press({ presses: PRESSES.slice(50), until: 300 });
    const answer = outcome();
    assert.ok(await go(3, answer));
    const known = await answer;
    assert.deepEqual(known, outcomeOf(replayOf(5, 300)));
    // Known already, it takes no go.
    assert.ok(await go(0, outcome()));
  });

  it('keeps nobody waiting for a play that is hours behind', async (t) => {
    const { follow, go } = stood(t);
    // Played by nobody it is soon lost, so many of them stand in for one that is not.
    for (let seed = 0; seed < 30; seed += 1)
      follow({ text: TEXT, seed }).press({ presses: [], until: 10 * HOUR });
    const { press, outcome } = follow({ text: TEXT, seed: 5 });
    press({ presses: PRESSES, until: 90 });
    assert.ok(await go(20, outcome()));
  });

  it('answers with nothing of what is no play, and of one let go of while it waits', async (t) => {
    const { follow, go } = stood(t);
    const none = follow({ text: 'no such words', seed: 5 });
    none.press({ presses: PRESSES, until: 90 });
    const nothing = none.outcome();
    assert.ok(await go(3, nothing));
    assert.equal(await nothing, null);
    const left = follow({ text: TEXT, seed: 5 });
    left.press({ presses: PRESSES, until: 90 });
    const unheard = left.outcome();
    left.drop();
    assert.ok(await go(0, unheard));
    assert.equal(await unheard, null);
  });

  it('gives up on a play with more to run than it has room for', async (t) => {
    const { follow, go } = stood(t);
    const { press, outcome } = follow({ text: TEXT, seed: 5 });
    const presses = Array.from({ length: 4096 }, () => 32);
    for (let nth = 0; nth <= 64; nth += 1) press({ presses, until: 0 });
    const answer = outcome();
    assert.ok(await go(1, answer));
    assert.equal(await answer, null);
  });
});
