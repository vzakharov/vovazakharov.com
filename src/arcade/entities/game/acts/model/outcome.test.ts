import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { chanceAt } from '@/arcade/shared/chance';

import { TELL_NOBODY } from '../../engine';
import { designsOf } from './designs';
import { bareOf, type Log, type Outcome, outcomeOf } from './outcome';
import { playthroughOf } from './playthrough';
import { pressing } from './presses';
import { completeScript, readScript, spellScript } from './script';

const script = completeScript(
  readScript('hunt by shoot against hunters as walk in open #3'),
);
assert.ok('acts' in script);
const TEXT = spellScript(script);
const ACTS = bareOf(designsOf(script) ?? []);
const SEED = 5;

/** Somebody's play to its last life, and the score they saw. */
function played(): { log: Log; score: number } {
  const play = playthroughOf({ acts: ACTS, seed: SEED, hasCards: true });
  const { note, presses } = pressing();
  while (!play.isOver()) {
    const input = Math.floor(chanceAt(11, Math.floor(play.ticks() / 7)) * 32);
    note(input);
    play.tick(input, TELL_NOBODY);
  }
  const { score } = play.standing();
  const log = { text: TEXT, seed: SEED, presses, ticks: play.ticks() };
  return { log, score };
}

/** What comes of `log`, and at how many stops. */
function judged(log: Log): { outcome: Outcome | null; stops: number } {
  const playing = outcomeOf(log);
  for (let stops = 0; ; stops += 1) {
    const { done, value } = playing.next();
    if (done === true) return { outcome: value, stops };
  }
}

describe('outcomeOf', () => {
  const { log, score } = played();

  it('comes to the score its player saw', () => {
    assert.ok(score > 0);
    assert.deepEqual(judged(log).outcome, { score, isLost: true });
  });

  it('stops on the way for whoever has others to attend to', () => {
    assert.equal(judged({ ...log, presses: [], ticks: 5000 }).stops, 5);
  });

  it('comes to another by another seed or other presses', () => {
    const others = [1, 2, 3, 4].map(
      (more) => judged({ ...log, seed: SEED + more }).outcome,
    );
    assert.ok(others.some((outcome) => outcome?.score !== score));
    assert.equal(judged({ ...log, presses: [] }).outcome?.score, 0);
  });

  it('knows a play that is not over', () => {
    const { outcome } = judged({ ...log, ticks: 200 });
    assert.equal(outcome?.isLost, false);
  });

  it('takes a sentence only as the grammar spells it', () => {
    for (const text of ['no such words', TEXT.toUpperCase(), `${TEXT} `]) {
      assert.equal(judged({ ...log, text }).outcome, null, text);
    }
  });
});
