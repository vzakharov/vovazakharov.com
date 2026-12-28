import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { MATCH_BURNS_FOR } from '@/cube/shared/backend-protocol';

import { askedOf, boxOut, type Input, type Player } from '../body';
import { play } from '../play';
import { allOpen, fire, FRAME, use } from '../play/index.test-only';
import { glowOf } from './match';
import {
  acted,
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
  stagesOf,
  struck,
  through,
  withMannequin,
} from './match/index.test-only';
import { handsOf } from './sight';

describe('a match in the hands', () => {
  it('comes out of the box and is walked about with', () => {
    assert.equal(held.match?.state, 'fresh');
    const walked = lastOf(through(held, 0.5, { walk: 1 }));
    assert.ok(walked.pose.u < held.pose.u - 0.05);
    assert.equal(walked.match?.state, 'fresh');
    assert.ok(holds(handsOf(walked), 'paper'), 'the box in the left hand');
  });

  it('goes back unstruck', () => {
    const back = play(held, order('away'), FRAME, allOpen, null);
    const played = through(back, 1);
    assert.equal(lastOf(played).match, null);
    assert.deepEqual(cuesOf(played), []);
    assert.deepEqual(handsOf(lastOf(played)), []);
  });

  it('is lit anywhere by one press, its body free to walk', () => {
    const played = through(play(held, fire, FRAME, allOpen, null), 0.6, {
      walk: 1,
    });
    assert.deepEqual(
      cuesOf(played).filter(({ cue }) => cue === 'match'),
      [
        { cue: 'match', does: 'rasps' },
        { cue: 'match', does: 'flares' },
      ],
    );
    assert.ok(lastOf(played).pose.u < held.pose.u - 0.05);
    assert.equal(lastOf(played).act, null);
  });

  it('gives light while it burns, and only then', () => {
    const played = through(lit, MATCH_BURNS_FOR, { walk: 0.2 });
    for (const player of [held, ...struck, ...played]) {
      const isLit = player.match?.state === 'lit';
      assert.equal(glowOf(player) !== null, isLit);
      // A match being struck throws sparks of the flame's own paper.
      if (player.match?.state === 'struck') continue;
      assert.equal(holds(handsOf(player), 'flame'), isLit);
    }
    assert.deepEqual(
      cuesOf(played).filter(({ cue }) => cue === 'match'),
      [{ cue: 'match', does: 'burns down' }],
    );
  });

  it('gutters low at the last, never brighter from cut to cut than it burnt', () => {
    const lights = through(lit, MATCH_BURNS_FOR)
      .map((player) => glowOf(player)?.bright)
      .filter((bright) => bright !== undefined);
    const steady = lights.slice(60, 420);
    const last = lights.slice(-30);
    assert.ok(Math.min(...steady) > 0.9);
    assert.ok(Math.max(...last) < 0.8 * Math.min(...steady));
    assert.ok(Math.min(...last) > 0.1, 'and yet burns');
  });

  it('goes out where the world has none, and is thrown away', () => {
    const denied = play(lit, order('denied'), FRAME, allOpen, null);
    assert.equal(denied.match?.state, 'out');
    assert.deepEqual(denied.cues, [{ cue: 'match', does: 'goes out' }]);
    const after = lastOf(through(denied, 2));
    assert.equal(after.thrown?.was.state, 'out');
    assert.equal(after.match?.box, BOX, 'its box comes up again');
    assert.equal(after.match.state, 'fresh');
  });

  it('is struck once it is held up, where it is asked for sooner', () => {
    const early = play(held, order({ box: OTHER_BOX }), FRAME, allOpen, null);
    const rising = lastOf(through(early, 0.7));
    assert.ok(rising.match !== null && rising.match.handsUp < 1);
    const fired = play(rising, fire, FRAME, allOpen, null);
    assert.equal(fired.match?.state, 'fresh');
    const after = lastOf(through(fired, 1));
    assert.equal(after.match?.state, 'lit');
    assert.equal(after.match.box, OTHER_BOX);
  });

  it('leaves the hand of doors free', () => {
    const by = { ...lit, pose: { ...lit.pose, u: 0.75, v: 0.75, yaw: 0 } };
    const next = play(by, use, FRAME, allShut, null);
    assert.notEqual(next.door, null);
    assert.equal(next.match?.state, 'lit');
  });
});

/** `from` with the box of a key pressed, `seconds` on. */
const keyed = (from: Player, box: string, seconds = 1.2) =>
  lastOf(through(play(from, order({ box }), FRAME, allOpen, null), seconds));

describe('one matchbox after another', () => {
  it('puts the box away at a second press of its key, and swaps it at another’s', () => {
    assert.equal(keyed(held, BOX).match, null);
    const swapped = keyed(held, OTHER_BOX);
    assert.equal(swapped.match?.box, OTHER_BOX);
    assert.equal(swapped.match.handsUp, 1);
    assert.equal(swapped.thrown, null);
  });

  it('throws a burning match first', () => {
    assert.notEqual(keyed(lit, BOX, 0.4).thrown, null);
    assert.equal(keyed(lit, BOX).match, null);
    const swapped = keyed(lit, OTHER_BOX);
    assert.equal(swapped.match?.box, OTHER_BOX);
    assert.equal(swapped.match.state, 'fresh');
  });

  it('keeps a box that is asked for again on its way down', () => {
    const going = keyed(held, OTHER_BOX, 0.2);
    assert.equal(boxOut(going.match), OTHER_BOX);
    const back = keyed(going, BOX);
    assert.equal(back.match?.box, BOX);
    assert.equal(back.match.handsUp, 1);
  });
});

/** The world telling a body that `BOX` is used up, and that `OTHER_BOX` comes after it. */
const usedUp = ({ match }: Player): Partial<Input> => ({
  left: match?.box === BOX ? 0 : 5,
  successor: OTHER_BOX,
});

describe('a matchbox used up', () => {
  it('stays while its last match burns, and then the next comes up', () => {
    const burning = lastOf(through(lit, MATCH_BURNS_FOR - 2, usedUp));
    assert.equal(burning.match?.state, 'lit');
    assert.equal(boxOut(burning.match), BOX);
    const after = lastOf(through(burning, 4, usedUp));
    assert.equal(after.match?.box, OTHER_BOX);
    assert.equal(after.match.state, 'fresh');
    assert.equal(after.match.handsUp, 1);
  });

  it('gives its place to the next too where its last is thrown away by hand', () => {
    const input = { ...order({ box: BOX }), ...usedUp(lit) };
    const thrown = play(lit, input, FRAME, allOpen, null);
    const after = lastOf(through(thrown, 1.5, usedUp));
    assert.equal(after.match?.box, OTHER_BOX);
  });

  it('leaves the hands empty where there is no other', () => {
    const none = { left: 0, successor: null };
    const after = lastOf(through(lit, MATCH_BURNS_FOR + 2, none));
    assert.equal(after.match, null);
  });

  it('goes down as soon as it is known to be empty', () => {
    const after = lastOf(through(held, 1.2, usedUp));
    assert.equal(after.match?.box, OTHER_BOX);
    assert.deepEqual(cuesOf(through(held, 1.2, usedUp)), []);
  });

  it('comes down for the box called for, not for the next', () => {
    const third = '1/5/5';
    const input = { ...order({ box: third }), ...usedUp(lit) };
    const thrown = play(lit, input, FRAME, allOpen, null);
    const after = lastOf(through(thrown, 1.5, usedUp));
    assert.equal(after.match?.box, third);
  });
});

describe('lighting a mannequin', () => {
  it('takes a match', () => {
    const next = play(beside, fire, FRAME, allOpen, null, withMannequin);
    assert.equal(next.act, null);
  });

  it('is one press, the body rooted until its hand is back', () => {
    const played = acted(
      withMannequin,
      (player) => ({
        walk: 1,
        told: askedOf(player) === 'light' ? 'done' : null,
      }),
      held,
      fire,
    );
    assert.deepEqual(stagesOf(played), [
      'readying',
      'reaching',
      'touching',
      'withdrawing',
    ]);
    const { u, v } = held.pose;
    for (const { pose } of played.slice(0, -1)) {
      assert.deepEqual([pose.u, pose.v], [u, v]);
    }
  });

  it('turns the eyes to it all but level, the flame held out before them', () => {
    const played = acted(withMannequin, () => ({ told: 'done' }), held, fire);
    const degreesDown = played.map(
      ({ pose }) => ((held.pose.elevation - pose.elevation) * 180) / Math.PI,
    );
    assert.ok(Math.max(...degreesDown) > 0.5);
    assert.ok(Math.max(...degreesDown) < 4);
    assert.ok(Math.abs(lastOf(played).pose.yaw - Math.PI) < 0.2);
  });

  it('is given up where the world has no such match', () => {
    const played = acted(
      withMannequin,
      ({ match }) => ({ match: match?.state === 'lit' ? 'denied' : null }),
      held,
      fire,
    );
    assert.deepEqual(stagesOf(played), ['readying', 'reaching']);
  });

  it('puts the flame to it, asks, and takes it back still burning, to be thrown away', () => {
    let asked = 0;
    const played = acted(
      withMannequin,
      (player) => {
        if (askedOf(player) === 'light') asked += 1;
        return { told: asked > 60 ? 'done' : null };
      },
      lit,
      fire,
    );
    assert.deepEqual(stagesOf(played), ['reaching', 'touching', 'withdrawing']);
    const { u, v } = lit.pose;
    for (const [index, { pose, match }] of played.entries()) {
      assert.deepEqual([pose.u, pose.v], [u, v], 'its feet rooted');
      assert.equal(match?.state, 'lit');
      const before = played[index - 1]?.pose ?? lit.pose;
      assert.ok(Math.abs(pose.yaw - before.yaw) < 0.08);
      const isLast = index === played.length - 1;
      assert.equal(match.flickedFor !== null, isLast);
    }
    assert.notEqual(lastOf(through(lastOf(played), 0.5)).thrown, null);
  });

  it('keeps the match, still burning, where the world refuses', () => {
    const played = acted(withMannequin, () => ({ told: 'refused' }), lit, fire);
    const after = lastOf(through(lastOf(played), 0.5));
    assert.equal(after.match?.state, 'lit');
    assert.equal(after.thrown, null);
  });

  it('never burns out on the way', () => {
    const late = lastOf(through(lit, MATCH_BURNS_FOR - 1.1));
    const played = acted(
      withMannequin,
      () => ({ told: 'refused' }),
      late,
      fire,
    );
    assert.ok(played.slice(0, -1).every(({ match }) => match?.state === 'lit'));
  });
});
