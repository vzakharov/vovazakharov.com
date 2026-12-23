import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { STILL } from './step';
import { AT_REST, CATCHES_AT, hasCaught, stroked } from './stroke';

const FRAME = 1 / 60;

/** Whether a hand turning `speed` radians a second for `seconds` lights the match, at `frame` seconds a frame. */
function catches(speed: number, seconds: number, frame = FRAME): boolean {
  let stroke = AT_REST;
  for (let t = 0; t < seconds; t += frame) {
    stroke = stroked(stroke, { ...STILL, yawBy: speed * frame }, frame);
    if (hasCaught(stroke)) return true;
  }
  return false;
}

describe('stroked', () => {
  it('catches on a flick, at any frame rate', () => {
    for (const frame of [1 / 30, 1 / 60, 1 / 144]) {
      assert.ok(catches(5, 0.15, frame), String(frame));
    }
  });

  it('never catches on a slow drag, however long', () => {
    for (const frame of [1 / 30, 1 / 60, 1 / 144]) {
      assert.ok(!catches(1.2, 10, frame), String(frame));
    }
  });

  it('does not catch on a stroke too short', () => {
    assert.ok(!catches(5, 0.03));
  });

  it('goes by where the hand has got to, not by how it shakes', () => {
    let stroke = AT_REST;
    for (let shake = 0; shake < 60; shake += 1) {
      const yawBy = (shake % 2 === 0 ? 1 : -1) * CATCHES_AT * 0.6;
      stroke = stroked(stroke, { ...STILL, yawBy }, FRAME);
      assert.ok(!hasCaught(stroke));
    }
  });

  it('catches on a flick any way', () => {
    for (const [yawBy, elevationBy] of [
      [-0.1, 0],
      [0, 0.1],
      [0.07, -0.07],
    ] as const) {
      let stroke = AT_REST;
      for (let frame = 0; frame < 5; frame += 1) {
        stroke = stroked(stroke, { ...STILL, yawBy, elevationBy }, FRAME);
      }
      assert.ok(hasCaught(stroke));
    }
  });

  it('strokes by itself once the key asks, and catches', () => {
    let stroke = stroked(AT_REST, { ...STILL, use: true }, FRAME);
    let frames = 1;
    while (!hasCaught(stroke)) {
      assert.ok(frames < 60);
      stroke = stroked(stroke, STILL, FRAME);
      frames += 1;
    }
    assert.ok(frames > 5, 'a stroke takes its time');
  });
});
