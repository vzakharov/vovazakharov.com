import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { finished } from '@/arcade/shared/steps';

import { CRITIC_SEED, judge, moveOf } from '../../critic';
import {
  type Game,
  gameOf,
  type Happening,
  type Tell,
  TELL_NOBODY,
} from '../../engine';
import { type Designed, designsOf } from './designs';
import { type Run, runOf } from './run';
import { completeScript, readScript } from './script';

/** An act with its expert's moves by it. */
type Practised = {
  game: Game;
  inside: Practised | null;
  inputAt: (tick: number) => number;
};

const practised = ({ design, inside }: Designed): Practised => {
  const { fault, moves } = finished(judge(design, CRITIC_SEED));
  assert.equal(fault, null);
  return {
    game: gameOf(design),
    inside: inside && practised(inside),
    inputAt: (tick) => moves[Math.floor(tick / moveOf(design))] ?? 0,
  };
};

const actsOf = (text: string): Practised[] => {
  const script = completeScript(readScript(text));
  assert.ok('acts' in script);
  return (designsOf(script) ?? []).map((one) => practised(one));
};

/** Plays the act that is on to its end, or to the first `what` that happens. */
function playTo(
  run: Run<Practised>,
  handsOf: (act: Practised) => (tick: number) => number,
  what?: Happening,
): void {
  const heard = new Set<Happening>();
  const tell: Tell = (one) => {
    heard.add(one);
  };
  while (run.standing().status === 'playing') {
    const { act } = run.now();
    run.tick(handsOf(act)(run.standing().ticks), tell);
    if (what !== undefined && heard.has(what)) return;
  }
}

const expert = ({ inputAt }: Practised) => inputAt;
const still = () => 0;
const nobody = () => still;

const DOORS =
  'gather by enter (gather by touch against drifters as walk in open) against patrols as walk in maze #1';

const DEEPER =
  'gather by enter (gather by enter (gather by touch against drifters as walk in open) against patrols as walk in maze) against patrols as walk in maze #1';

/** A game its player has gone through a door of, and through one behind that. */
function twoDoorsIn(begunWith?: number) {
  const [street] = actsOf(DEEPER);
  assert.ok(street !== undefined && street.inside !== null);
  const { design } = street.game;
  const lives = begunWith ?? design.lives;
  const begun = { ...street, game: gameOf({ ...design, lives }) };
  const run = runOf([begun], CRITIC_SEED);
  for (let nth = 0; nth < 2; nth += 1) playTo(run, expert, 'enter');
  assert.equal(run.now().act, street.inside.inside);
  return { run, street: begun, middle: street.inside, lives };
}

describe('runOf', () => {
  it('goes behind a door, and comes out by winning with the door done', () => {
    const [street] = actsOf(DOORS);
    assert.ok(street !== undefined && street.inside !== null);
    const run = runOf([street], CRITIC_SEED);
    const before = run.standing().progress;
    playTo(run, expert, 'enter');
    assert.equal(run.now().act, street.inside);
    playTo(run, expert);
    assert.equal(run.standing().status, 'won');
    const { score, lives } = run.standing();
    assert.ok(run.goOn(TELL_NOBODY));
    assert.equal(run.now().act, street);
    assert.ok(run.standing().progress > before);
    assert.equal(run.standing().score, score);
    assert.equal(run.standing().lives, lives);
  });

  it('lets the expert win every door where they all open on the one it knows', () => {
    const [street] = actsOf(DOORS);
    assert.ok(street !== undefined);
    const run = runOf([street], CRITIC_SEED, 0);
    do {
      playTo(run, expert);
      assert.equal(run.standing().status, 'won');
    } while (run.now().act !== street && run.goOn(TELL_NOBODY));
    assert.equal(run.standing().progress, 1);
  });

  it('puts whoever loses in there back out with a life less and the door shut', () => {
    const [street] = actsOf(DOORS);
    assert.ok(street !== undefined);
    const run = runOf([street], CRITIC_SEED);
    playTo(run, expert, 'enter');
    const { lives } = run.standing();
    playTo(run, nobody);
    assert.equal(run.standing().status, 'lost');
    assert.ok(!run.isLost());
    assert.ok(run.goOn(TELL_NOBODY));
    assert.equal(run.now().act, street);
    assert.equal(run.standing().lives, lives - 1);
    assert.equal(run.standing().progress, 0);
  });

  it('puts them out of that door and of no other', () => {
    const { run, middle, lives } = twoDoorsIn();
    playTo(run, nobody);
    assert.ok(run.goOn(TELL_NOBODY));
    assert.equal(run.now().act, middle);
    assert.equal(run.standing().status, 'playing');
    assert.equal(run.standing().lives, lives - 1);
  });

  it('is over once the last life is lost, however many doors in that is', () => {
    const { run, street } = twoDoorsIn(1);
    playTo(run, nobody);
    while (run.now().act !== street) {
      assert.equal(run.standing().status, 'lost');
      assert.ok(run.goOn(TELL_NOBODY));
      assert.equal(run.standing().lives, 0);
    }
    playTo(run, nobody);
    assert.ok(run.isLost());
    assert.ok(!run.goOn(TELL_NOBODY));
  });

  it('goes from act to act and round again, the score kept', () => {
    const acts = actsOf(
      'gather by touch against hunters as walk in open then hunt by shoot as rail in open #3',
    );
    const run = runOf(acts, CRITIC_SEED);
    for (const act of [...acts, acts[0]]) {
      assert.equal(run.now().act, act);
      const { score } = run.standing();
      playTo(run, expert);
      if (run.standing().nthRound > acts.length) break;
      assert.equal(run.standing().status, 'won');
      assert.ok(run.standing().score > score);
      assert.ok(run.goOn(TELL_NOBODY));
    }
    assert.equal(run.standing().nthRound, 3);
  });
});
