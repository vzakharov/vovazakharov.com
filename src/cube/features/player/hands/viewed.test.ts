import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { dot, type LyingPen, minus, ownPen } from '@/cube/entities/world';

import { boxOut, type Input, type Player, viewOf } from '../body';
import { NONE_AROUND, play } from '../play';
import { allOpen, fire, FRAME, room, use, view } from '../play/index.test-only';
import { matchPlaced } from './match';
import {
  allShut,
  beside,
  BOX,
  cornersOf,
  cuesOf,
  held,
  holds,
  lastOf,
  lit,
  order,
  OTHER_BOX,
  stagesOf,
  through,
} from './match/index.test-only';
import { handsOf } from './sight';

/** Seconds a look at a box takes, and a little over. */
const LOOK = 3.4;
/** Seconds into a look when the box is all the way up. */
const UP = 1.9;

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

const isLooking = ({ match }: Player): boolean =>
  match !== null && match.viewing !== null;

describe('looking at the box in the hands', () => {
  it('brings it up shut, and has it back with its match', () => {
    const played = looked(held, view, LOOK);
    assert.ok(played.some((player) => isLooking(player)));
    assert.deepEqual(cuesOf(played), []);
    const after = lastOf(played);
    assert.ok(!isLooking(after));
    assert.equal(after.match?.state, 'fresh');
    assert.equal(after.match.box, BOX);
    assert.equal(lastOf(looked(after, fire, 0.6)).match?.state, 'lit');
  });

  it('holds its label to the eye, the right way up, and no match with it', () => {
    const seen = lastOf(looked(held, view, UP));
    const { pose, act, match } = seen;
    assert.ok(match !== null && match.viewing !== null);
    const { eye, ahead, right, up } = viewOf(pose);
    const box = matchPlaced(pose, act, match).box?.at;
    assert.ok(box !== undefined);
    assert.ok(dot(box.faceward, ahead) < -0.9);
    assert.ok(dot(box.lengthwise, right) > 0.9);
    // Its own match waits out of sight meanwhile.
    const wood = handsOf(seen).filter(({ surface }) => surface === 'wood');
    for (const { corners } of wood) {
      const to = minus(corners[0], eye);
      assert.ok(dot(to, ahead) < -dot(to, up));
    }
  });

  it('is all on the screen of a phone, however it is turned', () => {
    const PHONE = 0.32;
    const looks = looked(held, view, LOOK).filter(
      ({ match }) => match?.viewing?.broughtUp === 1,
    );
    assert.ok(looks.length > 30);
    for (const seen of looks) {
      const { eye, ahead, right } = viewOf(seen.pose);
      const seenAside = cornersOf(handsOf(seen, PHONE), 'paper')
        .map((corner) => minus(corner, eye))
        .map((to) => Math.abs(dot(to, right)) / dot(to, ahead));
      assert.ok(Math.max(...seenAside) < PHONE);
    }
  });

  it('rocks it about its long axis alone, once back and once forth', () => {
    const leans = looked(held, view, LOOK)
      .filter(({ match }) => match?.viewing?.broughtUp === 1)
      .map(({ pose, act, match }) => {
        assert.ok(match !== null);
        const { right, up } = viewOf(pose);
        const box = matchPlaced(pose, act, match).box?.at;
        assert.ok(box !== undefined);
        assert.ok(Math.abs(dot(box.faceward, right)) < 0.01);
        assert.ok(dot(box.lengthwise, right) > 0.999);
        return dot(box.faceward, up);
      });
    assert.ok(Math.max(...leans) > 0.2);
    assert.ok(Math.min(...leans) < -0.2);
    const isRising = leans.slice(1).map((lean, i) => lean > (leans[i] ?? lean));
    const turns = isRising.filter(
      (rises, i) => i > 0 && rises !== isRising[i - 1],
    );
    assert.equal(turns.length, 2);
  });

  it('leaves the feet to walk on', () => {
    const played = through(pressed(held, view), 1, { walk: 1, left: 3 });
    assert.ok(isLooking(lastOf(played)));
    assert.ok(lastOf(played).pose.u < held.pose.u - 0.05);
  });

  it('is over at once for firing, a key, a door or the same key again', () => {
    const seen = lastOf(looked(held, view, UP));
    const fired = lastOf(looked(seen, fire, 0.8));
    assert.equal(fired.match?.state, 'lit');
    const swapped = lastOf(looked(seen, order({ box: OTHER_BOX }), 1.2));
    assert.equal(swapped.match?.box, OTHER_BOX);
    assert.ok(!isLooking(lastOf(looked(seen, view, 0.4))));

    const by = { ...seen, pose: { ...seen.pose, u: 0.75, v: 0.75, yaw: 0 } };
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
    for (const player of played) assert.equal(boxOut(player.match), BOX);
    const after = lastOf(played).match;
    assert.equal(after?.state, 'fresh');
    assert.equal(after.handsUp, 1);
  });

  it('shows no match with it', () => {
    const seen = lastOf(looked(beside, asked, UP));
    assert.equal(seen.match?.box, EMPTY);
    assert.ok(holds(handsOf(seen), 'paper'));
    assert.ok(!holds(handsOf(seen), 'wood'));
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
    const seen = lastOf(looked(held, asked, 0.6 + UP));
    assert.equal(seen.match?.box, EMPTY);
    for (const box of [BOX, OTHER_BOX]) {
      const after = lastOf(looked(seen, order({ box }), 1.2)).match;
      assert.equal(after?.box, box);
      assert.equal(after.handsUp, 1);
    }
    assert.equal(lastOf(looked(seen, order('away'), 1.2)).match, null);
  });

  it('makes way for firing, which strikes a match of the box from before it', () => {
    const seen = lastOf(looked(held, asked, 0.6 + UP));
    const after = lastOf(looked(seen, fire, 1.8)).match;
    assert.equal(after?.box, BOX);
    assert.equal(after.state, 'lit');
  });
});

/** A pen found on another floor. */
const penOf = (kind: LyingPen['kind']): LyingPen =>
  ownPen({ room: '9/40/40', kind, ink: 0x10_40_80 });

/** What has that pen looked at. */
const seeing = (kind: LyingPen['kind']) => ({
  ...order(null),
  penSeen: penOf(kind),
});

describe('looking at a pen from the inventory', () => {
  /** Seconds a look at a pen with a cap takes, and a little over. */
  const PEN_LOOK = 3.5;

  it('has it out of the pocket in a hand, its cap off and on again, and back', () => {
    const played = looked(beside, seeing('ballpoint'), PEN_LOOK);
    assert.deepEqual(stagesOf(played), ['raising']);
    assert.deepEqual(cuesOf(played), [{ cue: 'cap' }]);
    assert.equal(lastOf(played).found, null);
    for (const player of played.filter(({ found }) => found !== null)) {
      const quads = handsOf(player);
      const [pen, hand] = [
        cornersOf(quads, 'plastic'),
        cornersOf(quads, 'skin'),
      ];
      const apart = pen.map((at) =>
        Math.min(...hand.map((by) => Math.hypot(...minus(at, by)))),
      );
      assert.ok(Math.min(...apart) < 0.004, 'held from the first frame on');
    }
  });

  it('turns over one with no cap', () => {
    const played = looked(beside, seeing('pencil'), 2.4);
    assert.ok(played.some(({ found }) => found !== null));
    assert.deepEqual(cuesOf(played), []);
    assert.equal(lastOf(played).found, null);
  });

  it('has the matchbox out of the way for it, and leaves the feet to walk on', () => {
    const input = { ...seeing('marker'), walk: 1 };
    const played = through(pressed(held, input), PEN_LOOK + 1, (player) => ({
      ...told(player),
      walk: 1,
    }));
    assert.ok(played.some(({ match }) => match?.handsUp === 0));
    assert.equal(lastOf(played).match?.handsUp, 1);
    assert.ok(lastOf(played).pose.u !== held.pose.u);
  });

  it('gives way to a hand that takes a thing, and leaves one that has set out for it be', () => {
    const find = { ...penOf('crayon'), room, at: [0.4, 0.16, 0.5] } as const;
    const around = { ...NONE_AROUND, finds: [find] };
    const seen = lastOf(looked(beside, seeing('ballpoint'), 1));
    const taking = play(seen, use, FRAME, allOpen, null, around);
    assert.equal(taking.found?.find, find);
    const asked = play(taking, seeing('ballpoint'), FRAME, allOpen, null);
    assert.equal(asked.found?.find, find);
  });
});
