import assert from 'node:assert/strict';
import { describe, it, mock } from 'node:test';

import { blankGlass } from '@/arcade/shared/glass';
import { PAD } from '@/arcade/entities/game';

import type { Play } from '../../play';
import { pictureSeen } from './recording.test-kit';
import { turnOf } from './turn';

const FRAME = 0.05;
const SCORE = 1240;

/** A turn whose play is over when a test says so, and what is asked about it; null for nothing. */
function begun(asks: string | null = 'KEEP IT?') {
  let [isLost, isOver] = [false, false];
  const played = mock.fn();
  const dispose = mock.fn();
  const play: Play = {
    text: 'hunt by shoot #7',
    seed: 7,
    presses: [],
    ticks: () => 900,
    standing: () => ({
      status: 'lost',
      score: SCORE,
      lives: 0,
      nthRound: 1,
      ticks: 900,
      progress: 0,
      meter: null,
      time: null,
      safe: false,
      scared: false,
      fallsTo: 0,
      next: 0,
      rank: null,
      lap: null,
    }),
    isLost: () => isLost,
    isOver: () => isOver,
    isFeat: () => false,
    frame: played,
    dispose,
  };
  const { picture, scene } = pictureSeen();
  const hear = mock.fn();
  const offer = mock.fn(() => (asks === null ? null : { asks, record: null }));
  const turn = turnOf({ play, picture }, { hear, offer });
  const glass = blankGlass();
  return {
    turn,
    hear,
    offer,
    scene,
    played,
    dispose,
    /** Has the play be lost from here on. */
    lose: (): void => {
      isLost = true;
    },
    /** Has it be over, its end having been on the glass for as long as it is. */
    part: (): void => {
      [isLost, isOver] = [true, true];
    },
    hold: (input: number, seconds: number): void => {
      for (let past = 0; past < seconds - FRAME / 2; past += FRAME) {
        turn.frame(FRAME, input, glass);
      }
    },
  };
}

describe('a turn at a machine', () => {
  it('asks about a play once its end has been read, kept and silent by then', () => {
    const { turn, hear, offer, scene, lose, part, hold, dispose } = begun();
    hold(PAD.left, 0.1);
    assert.ok(turn.isInHand());
    lose();
    hold(0, 5);
    assert.equal(offer.mock.callCount(), 0);
    part();
    assert.ok(!turn.isInHand());
    hold(0, FRAME);
    const shown = scene();
    assert.ok(shown?.show === 'asks');
    assert.deepEqual(shown.says, [String(SCORE), 'KEEP IT?']);
    assert.equal(hear.mock.callCount(), 1);
    assert.equal(dispose.mock.callCount(), 1);
    assert.ok(!turn.isOver());
    hold(0, 1);
    hold(PAD.button, FRAME);
    assert.ok(turn.isOver());
    turn.dispose();
    assert.equal(hear.mock.callCount(), 1);
    assert.equal(offer.mock.callCount(), 1);
  });

  it('goes on from a play that is lost at a press, though not at one that was still meant for it', () => {
    const { offer, lose, hold } = begun();
    hold(PAD.button, 0.1);
    lose();
    hold(PAD.button, 0.5);
    hold(0, 0.1);
    hold(PAD.button, 1);
    assert.equal(offer.mock.callCount(), 0);
    hold(0, 0.1);
    hold(PAD.button, FRAME);
    assert.equal(offer.mock.callCount(), 1);
  });

  it('is over with its play where nothing is asked', () => {
    const { turn, hear, offer, part, hold } = begun(null);
    hold(PAD.button, 0.1);
    part();
    hold(0, 0.2);
    assert.ok(turn.isOver());
    assert.equal(offer.mock.callCount(), 1);
    turn.dispose();
    assert.equal(hear.mock.callCount(), 1);
  });

  it('asks nothing of a play nobody touched, nor keeps it', () => {
    const { turn, hear, offer, part, hold } = begun();
    hold(0, 1);
    part();
    hold(0, FRAME);
    assert.ok(turn.isOver());
    turn.dispose();
    assert.equal(offer.mock.callCount(), 0);
    assert.equal(hear.mock.callCount(), 0);
  });

  it('is kept as it is left in the middle', () => {
    const { turn, hear, offer, hold, dispose } = begun();
    hold(PAD.right, 0.2);
    turn.dispose();
    assert.equal(hear.mock.callCount(), 1);
    assert.equal(offer.mock.callCount(), 0);
    assert.equal(dispose.mock.callCount(), 1);
  });
});

describe('getting up in the middle of a play', () => {
  it('waits for the question about its score to be answered, the play ended by it', () => {
    const { turn, hear, played, scene, hold, dispose } = begun();
    hold(PAD.right, 0.2);
    const ran = played.mock.callCount();
    assert.ok(!turn.getUp());
    assert.ok(!turn.isInHand());
    assert.equal(hear.mock.callCount(), 1);
    assert.equal(dispose.mock.callCount(), 1);
    hold(0, 1);
    assert.equal(played.mock.callCount(), ran);
    assert.equal(scene()?.show, 'asks');
    assert.ok(!turn.isOver());
    hold(PAD.button, FRAME);
    assert.ok(turn.isOver());
  });

  it('waits no longer than for the next time they get up', () => {
    const { turn, offer, hold } = begun();
    hold(PAD.right, 0.2);
    assert.ok(!turn.getUp());
    assert.ok(turn.getUp());
    assert.equal(offer.mock.callCount(), 1);
  });

  it('waits for nothing where nothing is asked, or nobody touched the play', () => {
    const unasked = begun(null);
    unasked.hold(PAD.right, 0.2);
    assert.ok(unasked.turn.getUp());
    const untouched = begun();
    untouched.hold(0, 0.2);
    assert.ok(untouched.turn.getUp());
    assert.equal(untouched.offer.mock.callCount(), 0);
  });
});
