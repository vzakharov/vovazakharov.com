import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { steered } from './steer';
import { centredOn, panned } from './view';

const SIZE = { width: 200, height: 100 };
const EYE = { x: 5n, y: 7n, u: 0.5, v: 0.25 };
const MOVED = { ...EYE, x: 6n };
const ROOMS = [
  { x: 0n, y: 0n },
  { x: 9n, y: 4n },
];

describe("the whole floor's view", () => {
  it('opens on the eye and follows it', () => {
    const opened = steered(null, null, EYE, ROOMS, SIZE, 28);
    assert.deepEqual(opened, {
      view: centredOn(EYE, EYE, 28),
      follows: true,
    });
    const after = steered(opened, null, MOVED, ROOMS, SIZE, 28);
    assert.equal(after.view.anchor.x, 6n);
  });

  it('zooms about its middle, still following', () => {
    const opened = steered(null, null, EYE, ROOMS, SIZE, 28);
    const zoomedIn = steered(opened, 'in', EYE, ROOMS, SIZE, 28);
    assert.equal(zoomedIn.view.side, 42);
    assert.deepEqual(zoomedIn.view.at, opened.view.at);
    assert.ok(zoomedIn.follows);
    const back = steered(zoomedIn, 'out', MOVED, ROOMS, SIZE, 28);
    assert.equal(back.view.side, 28);
    assert.equal(back.view.anchor.x, 6n);
  });

  it('stays where a pan left it until centred, keeping its zoom', () => {
    const left = {
      view: panned(centredOn(EYE, EYE, 40), 30, 0),
      follows: false,
    };
    assert.deepEqual(steered(left, null, MOVED, ROOMS, SIZE, 28), left);
    assert.deepEqual(steered(left, 'centre', MOVED, ROOMS, SIZE, 28), {
      view: centredOn(MOVED, MOVED, 40),
      follows: true,
    });
  });

  it('frames the rooms seen and lets the eye go', () => {
    const framed = steered(null, 'fit', EYE, ROOMS, SIZE, 28);
    assert.ok(!framed.follows);
    assert.equal(framed.view.side, 10 * 0.9 * 2);
    const unseen = steered(null, 'fit', EYE, [], SIZE, 28);
    assert.ok(unseen.follows);
  });
});
