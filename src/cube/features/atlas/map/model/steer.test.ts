import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { centredOn, panned, wholeFloor } from '../../chart';
import { steered, zoomedSide } from './steer';

const SIZE = { width: 200, height: 100 };
const EYE = { n: 6, x: 5n, y: 7n, u: 0.5, v: 0.25 };
const MOVED = { ...EYE, x: 6n };

describe("the whole floor's view", () => {
  it('opens on the eye and follows it', () => {
    const opened = steered(null, null, EYE, SIZE, 28);
    assert.deepEqual(opened, {
      view: centredOn(EYE, EYE, 28),
      followsEye: true,
      back: null,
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
      back: null,
    };
    assert.deepEqual(steered(left, null, MOVED, SIZE, 28), left);
    assert.deepEqual(steered(left, 'centre', MOVED, SIZE, 28), {
      view: centredOn(MOVED, MOVED, 40),
      followsEye: true,
      back: null,
    });
  });

  it('lets the eye go on a second centre, staying where it was', () => {
    const opened = steered(null, null, EYE, SIZE, 28);
    const kept = steered(opened, 'centre', EYE, SIZE, 28);
    assert.deepEqual(kept, { ...opened, followsEye: false });
    assert.deepEqual(steered(kept, null, MOVED, SIZE, 28), kept);
  });

  it('shows the floor whole and, pressed again, goes back to following', () => {
    const opened = steered(null, 'in', EYE, SIZE, 28);
    const whole = steered(opened, 'whole', EYE, SIZE, 28);
    assert.deepEqual(whole.view, wholeFloor(EYE.n, SIZE));
    assert.ok(!whole.followsEye);
    assert.deepEqual(steered(whole, null, MOVED, SIZE, 28), whole);
    const back = steered(whole, 'whole', MOVED, SIZE, 28);
    assert.deepEqual(back, {
      view: centredOn(MOVED, MOVED, 42),
      followsEye: true,
      back: null,
    });
  });

  it('forgets the way back once zoomed from the whole floor', () => {
    const opened = steered(null, null, EYE, SIZE, 28);
    const whole = steered(opened, 'whole', EYE, SIZE, 28);
    assert.notEqual(whole.back, null);
    const nearer = steered(whole, 'in', EYE, SIZE, 28);
    assert.equal(nearer.back, null);
    assert.deepEqual(
      steered(nearer, 'whole', EYE, SIZE, 28).view,
      wholeFloor(EYE.n, SIZE),
    );
  });

  it('opens afresh on the floor the eye moved to', () => {
    const whole = steered(null, 'whole', EYE, SIZE, 28);
    const below = { ...EYE, n: 7 };
    assert.deepEqual(steered(whole, null, below, SIZE, 28), {
      view: centredOn(below, below, 28),
      followsEye: true,
      back: null,
    });
  });
});

describe("the corner's zoom", () => {
  it('steps by the whole floor’s step, within its bounds', () => {
    assert.equal(zoomedSide(18, 'in', 6, SIZE), 27);
    assert.equal(zoomedSide(18, 'out', 6, SIZE), 12);
    assert.equal(zoomedSide(90, 'in', 6, SIZE), 96);
    assert.equal(zoomedSide(4, 'out', 6, SIZE), 100 / 32);
  });
});
