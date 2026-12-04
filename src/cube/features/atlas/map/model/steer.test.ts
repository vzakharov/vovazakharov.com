import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { steered } from './steer';
import { centredOn, panned } from './view';

const SIZE = { width: 200, height: 100 };
const EYE = { x: 5n, y: 7n, u: 0.5, v: 0.25 };
const MOVED = { ...EYE, x: 6n };

describe("the whole floor's view", () => {
  it('opens on the eye and follows it', () => {
    const opened = steered(null, null, EYE, SIZE, 28);
    assert.deepEqual(opened, {
      view: centredOn(EYE, EYE, 28),
      followsEye: true,
    });
    const after = steered(opened, null, MOVED, SIZE, 28);
    assert.equal(after.view.anchor.x, 6n);
  });

  it('zooms about its middle, still following', () => {
    const opened = steered(null, null, EYE, SIZE, 28);
    const zoomedIn = steered(opened, 'in', EYE, SIZE, 28);
    assert.equal(zoomedIn.view.side, 42);
    assert.deepEqual(zoomedIn.view.at, opened.view.at);
    assert.ok(zoomedIn.followsEye);
    const back = steered(zoomedIn, 'out', MOVED, SIZE, 28);
    assert.equal(back.view.side, 28);
    assert.equal(back.view.anchor.x, 6n);
  });

  it('stays where a pan left it until centred, keeping its zoom', () => {
    const left = {
      view: panned(centredOn(EYE, EYE, 40), 30, 0),
      followsEye: false,
    };
    assert.deepEqual(steered(left, null, MOVED, SIZE, 28), left);
    assert.deepEqual(steered(left, 'centre', MOVED, SIZE, 28), {
      view: centredOn(MOVED, MOVED, 40),
      followsEye: true,
    });
  });

  it('lets the eye go on a second centre, staying where it was', () => {
    const opened = steered(null, null, EYE, SIZE, 28);
    const kept = steered(opened, 'centre', EYE, SIZE, 28);
    assert.deepEqual(kept, { ...opened, followsEye: false });
    assert.deepEqual(steered(kept, null, MOVED, SIZE, 28), kept);
  });
});
