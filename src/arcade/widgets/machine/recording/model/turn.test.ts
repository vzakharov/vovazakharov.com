import assert from 'node:assert/strict';
import { describe, it, mock } from 'node:test';

import { blankGlass } from '@/arcade/shared/glass';
import { PAD } from '@/arcade/entities/game';

import type { Play } from '../../play';
import { pictureSeen } from './recording.test-kit';
import { turnOf } from './turn';

const FRAME = 0.05;
const LINGERS = 1;
const SCORE = 1240;

/** A turn whose play is over when a test says so, and what is asked about it; null for nothing. */
function begun(asks: string | null = 'KEEP IT?') {
  let isOver = false;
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
    isLost: () => isOver,
    isOver: () => isOver,
    isFeat: () => false,
    frame: played,
    dispose,
  };
  const { picture, scene } = pictureSeen();
  const hear = mock.fn();
  const offer = mock.fn(() => (asks === null ? null : { asks, record: null }));
  const turn = turnOf({ play, picture, lingers: LINGERS }, { hear, offer });
  const glass = blankGlass();
  return {
    turn,
    hear,
    offer,
    scene,
    played,
    dispose,
    /** Has the play be over from here on. */
    lose: (): void => {
      isOver = true;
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
    const { turn, hear, offer, scene, lose, hold, dispose } = begun();
    hold(PAD.left, 0.1);
    assert.ok(turn.isInHand());
    lose();
    hold(0, LINGERS - FRAME);
    assert.ok(!turn.isInHand());
    assert.equal(offer.mock.callCount(), 0);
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

  it('is over with its play where nothing is asked', () => {
    const { turn, hear, lose, hold } = begun(null);
    hold(PAD.button, 0.1);
    lose();
    hold(0, LINGERS);
    assert.ok(turn.isOver());
    turn.dispose();
    assert.equal(hear.mock.callCount(), 1);
  });

  it('asks nothing of a play nobody touched, nor keeps it', () => {
    const { turn, hear, offer, lose, hold } = begun();
    hold(0, 1);
    lose();
    hold(0, LINGERS);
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
