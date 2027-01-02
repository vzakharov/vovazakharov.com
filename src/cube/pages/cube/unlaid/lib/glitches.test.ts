import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { frameAt, glitchOf, SHEET_FRAMES, tickAt } from './glitches';

const TICKS = Array.from({ length: 400 }, (_, tick) => tick);

describe('the sheet where no room is yet', () => {
  it('is whole more often than not, and breaks every way it has', () => {
    const frames = TICKS.map((tick) => frameAt(0, tick));
    const whole = frames.filter((frame) => frame === 0).length;
    assert.ok(whole > TICKS.length / 2);
    assert.deepEqual(
      [...new Set(frames)].toSorted((a, b) => a - b),
      Array.from({ length: SHEET_FRAMES }, (_, frame) => frame),
    );
  });

  it('breaks on its own, not with the one beside it', () => {
    const isAlike = TICKS.filter(
      (tick) => frameAt(0, tick) === frameAt(1, tick),
    );
    assert.ok(isAlike.length < 0.8 * TICKS.length);
  });

  it('is at the same frame whenever it is asked within a tick', () => {
    assert.equal(tickAt(1000), tickAt(1001));
    assert.ok(tickAt(2000) > tickAt(1000));
  });

  it('is torn in strips that make a whole one, none off in the frame that is whole', () => {
    for (let frame = 0; frame < SHEET_FRAMES; frame += 1) {
      const { strips } = glitchOf(frame);
      const all = strips.reduce((sum, { tall }) => sum + tall, 0);
      assert.ok(Math.abs(all - 1) < 1e-9);
      assert.equal(
        strips.some(({ by }) => by !== 0),
        frame !== 0,
      );
    }
  });
});
