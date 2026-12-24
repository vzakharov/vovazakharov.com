import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { dot, minus } from '@/cube/entities/world';

import { boxOut, type Input, type Player, viewOf } from '../../body';
import { play } from '../../play';
import { allOpen, fire, FRAME, use, view } from '../../play.test-kit';
import { handsOf } from './hands';
import { matchPlaced } from './matches';
import {
  allShut,
  beside,
  BOX,
  cuesOf,
  held,
  holds,
  lastOf,
  lit,
  order,
  OTHER_BOX,
  through,
} from './matches.test-kit';

/** Seconds a look at a box takes, and a little over. */
const LOOK = 3.4;
/** Seconds into a look when the drawer is open. */
const OPEN = 1.9;

const EMPTY = '1/6/6';

/** The world telling a body of three in every box but `EMPTY`. */
const told = ({ match }: Player): Partial<Input> => ({
  left: match?.box === EMPTY ? 0 : 3,
  successor: OTHER_BOX,
});

const pressed = (from: Player, input: Input): Player =>
  play(from, { ...input, ...told(from) }, FRAME, allOpen, null);

const looked = (from: Player, input: Input, seconds: number): Player[] =>
  through(pressed(from, input), seconds, told);

const woodOf = (player: Player): number =>
  handsOf(player).filter(({ surface }) => surface === 'wood').length;

const isLooking = ({ match }: Player): boolean =>
  match !== null && match.viewing !== null;

describe('looking at the box in the hands', () => {
  it('brings it up, slides it open on its matches, and has it back with its match', () => {
    const played = looked(held, view, LOOK);
    assert.ok(played.some((player) => isLooking(player)));
    assert.deepEqual(cuesOf(played), [{ cue: 'matchbox' }]);
    const after = lastOf(played);
    assert.ok(!isLooking(after));
    assert.equal(after.match?.state, 'fresh');
    assert.equal(after.match.box, BOX);
    assert.equal(lastOf(looked(after, fire, 0.6)).match?.state, 'lit');
  });

  it('holds its label to the eye, the right way up, with as many matches as there are', () => {
    const open = lastOf(looked(held, view, OPEN));
    const { pose, act, match } = open;
    assert.ok(match !== null && match.viewing !== null);
    assert.equal(match.viewing.holds, 3);
    const { ahead, right } = viewOf(pose);
    const box = matchPlaced(pose, act, match).box?.at;
    assert.ok(box !== undefined);
    assert.ok(dot(box.labelward, ahead) < -0.9);
    assert.ok(dot(box.lengthwise, right) > 0.9);
    // Its own match waits out of sight meanwhile.
    assert.equal(woodOf(open), (3 + 1) * woodOf(held));
  });

  it('is all on the screen of a phone, its drawer open too', () => {
    const PHONE = 0.32;
    const open = lastOf(looked(held, view, OPEN));
    const { eye, ahead, right } = viewOf(open.pose);
    const seenAside = handsOf(open, PHONE)
      .filter(({ surface }) => surface === 'paper' || surface === 'wood')
      .flatMap(({ corners }) => corners)
      .map((corner) => minus(corner, eye))
      .map((to) => Math.abs(dot(to, right)) / dot(to, ahead));
    assert.ok(Math.max(...seenAside) < PHONE);
  });

  it('leaves the feet to walk on', () => {
    const played = through(pressed(held, view), 1, { walk: 1, left: 3 });
    assert.ok(isLooking(lastOf(played)));
    assert.ok(lastOf(played).pose.u < held.pose.u - 0.05);
  });

  it('is over at once for firing, a key, a door or the same key again', () => {
    const open = lastOf(looked(held, view, OPEN));
    const fired = lastOf(looked(open, fire, 0.8));
    assert.equal(fired.match?.state, 'lit');
    const swapped = lastOf(looked(open, order({ box: OTHER_BOX }), 1.2));
    assert.equal(swapped.match?.box, OTHER_BOX);
    assert.ok(!isLooking(lastOf(looked(open, view, 0.4))));

    const by = { ...open, pose: { ...open.pose, u: 0.75, v: 0.75, yaw: 0 } };
    const opened = play(by, use, FRAME, allShut, null);
    assert.notEqual(opened.door, null);
    assert.equal(opened.match?.viewing?.isOver, true);
  });

  it('is not for a match being struck or burning, nor for free hands', () => {
    assert.ok(!isLooking(pressed(lit, view)));
    assert.equal(pressed(beside, view).match, null);
  });
});

describe('looking at an empty box from the inventory', () => {
  const asked = order({ view: EMPTY });

  it('puts the box in the hands away for it, and brings that one back', () => {
    const played = looked(held, asked, 1 + LOOK + 1);
    const boxes = played.map(({ match }) => match?.box ?? null);
    assert.deepEqual(
      boxes.filter((box, i) => box !== boxes[i - 1]),
      [BOX, EMPTY, BOX],
    );
    assert.deepEqual(cuesOf(played), [{ cue: 'matchbox' }]);
    for (const player of played) assert.equal(boxOut(player.match), BOX);
    const after = lastOf(played).match;
    assert.equal(after?.state, 'fresh');
    assert.equal(after.handsUp, 1);
  });

  it('shows no match with it', () => {
    const open = lastOf(looked(beside, asked, OPEN));
    assert.equal(open.match?.box, EMPTY);
    assert.ok(holds(handsOf(open), 'paper'));
    assert.ok(!holds(handsOf(open), 'wood'));
  });

  it('leaves free hands free after it', () => {
    assert.equal(lastOf(looked(beside, asked, LOOK + 0.6)).match, null);
  });

  it('throws a burning match first', () => {
    const played = looked(lit, asked, 1 + LOOK + 1);
    assert.ok(played.some(({ thrown }) => thrown !== null));
    assert.ok(played.some(({ match }) => match?.box === EMPTY));
    assert.equal(lastOf(played).match?.box, BOX);
  });

  it('makes way at once for the box of a key, the one from before it too', () => {
    const open = lastOf(looked(held, asked, 0.6 + OPEN));
    assert.equal(open.match?.box, EMPTY);
    for (const box of [BOX, OTHER_BOX]) {
      const after = lastOf(looked(open, order({ box }), 1.2)).match;
      assert.equal(after?.box, box);
      assert.equal(after.handsUp, 1);
    }
    assert.equal(lastOf(looked(open, order('away'), 1.2)).match, null);
  });

  it('makes way for firing, which strikes a match of the box from before it', () => {
    const open = lastOf(looked(held, asked, 0.6 + OPEN));
    const after = lastOf(looked(open, fire, 1.8)).match;
    assert.equal(after?.box, BOX);
    assert.equal(after.state, 'lit');
  });
});
