import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { TELL_NOBODY } from '../../engine';
import { designsOf } from './designs';
import { fidgeting } from './fidgeting.test-kit';
import { bareOf, type Outcome, outcomeOf, type Replay } from './outcome';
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
function played(): { replay: Replay; score: number } {
  const play = playthroughOf({ acts: ACTS, seed: SEED, hasCards: true });
  const { note, presses } = pressing();
  const hands = fidgeting(11);
  while (!play.isOver()) {
    const input = hands(play.ticks());
    note(input);
    play.tick(input, TELL_NOBODY);
  }
  const { score } = play.standing();
  const replay = { text: TEXT, seed: SEED, presses, ticks: play.ticks() };
  return { replay, score };
}

/** What comes of `replay`, and at how many stops. */
function judged(replay: Replay): { outcome: Outcome | null; stops: number } {
  const playing = outcomeOf(replay);
  for (let stops = 0; ; stops += 1) {
    const { done, value } = playing.next();
    if (done === true) return { outcome: value, stops };
  }
}

describe('outcomeOf', () => {
  const { replay, score } = played();

  it('comes to the score its player saw', () => {
    assert.ok(score > 0);
    assert.deepEqual(judged(replay).outcome, { score, isLost: true });
  });

  it('stops on the way for whoever has others to attend to', () => {
    assert.equal(judged({ ...replay, presses: [], ticks: 5000 }).stops, 5);
  });

  it('comes to another by another seed or other presses', () => {
    const others = [1, 2, 3, 4].map(
      (more) => judged({ ...replay, seed: SEED + more }).outcome,
    );
    assert.ok(others.some((outcome) => outcome?.score !== score));
    assert.equal(judged({ ...replay, presses: [] }).outcome?.score, 0);
  });

  it('knows a play that is not over', () => {
    const { outcome } = judged({ ...replay, ticks: 200 });
    assert.equal(outcome?.isLost, false);
  });

  it('takes a sentence only as the grammar spells it', () => {
    for (const text of ['no such words', TEXT.toUpperCase(), `${TEXT} `]) {
      assert.equal(judged({ ...replay, text }).outcome, null, text);
    }
  });
});
