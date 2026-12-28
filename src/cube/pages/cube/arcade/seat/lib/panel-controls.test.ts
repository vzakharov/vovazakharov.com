import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { PAD } from '@/arcade/entities/game';

import type { Facet } from '@/cube/entities/world';

import { leantOn, touchedOn, UPRIGHT } from './panel-controls';

/** A level panel, its left end at 0 and its far edge away along -z. */
const panel: Facet = {
  room: { n: 10, x: 3n, y: 4n },
  normal: [0, 1, 0],
  corners: [
    [0, 0.2, 0.1],
    [0.12, 0.2, 0.1],
    [0.12, 0.2, 0],
    [0, 0.2, 0],
  ],
};

describe('leantOn', () => {
  it('goes over to what is held within a few frames, and back', () => {
    const begun = leantOn(UPRIGHT, PAD.left | PAD.button, 0.02);
    assert.ok(begun.tipped[0] < 0 && begun.tipped[0] > -1);
    const held = leantOn(begun, PAD.left | PAD.button, 0.1);
    assert.deepEqual(held, { tipped: [-1, 0], buttonDown: 1 });
    assert.deepEqual(leantOn(held, 0, 0.1), UPRIGHT);
  });

  it('stays upright between two ways held at once', () => {
    assert.deepEqual(leantOn(UPRIGHT, PAD.left | PAD.right, 1), UPRIGHT);
  });
});

describe('touchedOn', () => {
  it('has the ball go with the stick and the finger down with the button', () => {
    const rest = touchedOn(panel, UPRIGHT);
    const { ball, fingertip } = touchedOn(panel, {
      tipped: [-1, 1],
      buttonDown: 1,
    });
    assert.ok(ball[0] < rest.ball[0] && ball[2] < rest.ball[2]);
    assert.ok(fingertip[1] < rest.fingertip[1] && fingertip[1] > 0.2);
  });
});
