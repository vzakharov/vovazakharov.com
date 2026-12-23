import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { MATCH_BURNS_FOR } from '@/cube/shared/backend-protocol';

import { askedOf, type Find, type Player, standingAt } from '../../body';
import { type Around, NONE_AROUND, play } from '../../play';
import { allOpen, FRAME, room, use } from '../../play.test-kit';
import { glowOf } from './glow';
import { handsOf } from './hands';
import {
  acted,
  beside,
  cuesOf,
  held,
  holds,
  lastOf,
  lit,
  order,
  struck,
  through,
  withMannequin,
} from './matches.test-kit';

const matchbox: Find = {
  room,
  at: [0.4, 0.16, 0.5],
  yaw: 0.4,
  as: 'matchbox',
};
const stagesOf = (played: readonly Player[]): string[] => {
  const stages = played.flatMap(({ act }) =>
    act !== null && 'stage' in act ? [act.stage] : [],
  );
  return stages.filter((stage, index) => stage !== stages[index - 1]);
};

const withBox: Around = { ...NONE_AROUND, find: matchbox };
const withMatch: Around = {
  ...NONE_AROUND,
  find: { ...matchbox, as: 'match' },
};

describe('taking a find', () => {
  it('waits with its hand on the box for the world, then has it', () => {
    let asked = 0;
    const played = acted(withBox, (player) => {
      if (askedOf(player) === 'take') asked += 1;
      return { told: asked > 30 ? 'done' : null };
    });
    assert.deepEqual(stagesOf(played), ['reaching', 'asking', 'raising']);
    assert.ok(asked > 30);
    assert.deepEqual(cuesOf(played), [{ cue: 'matchbox' }]);
    for (const player of played) {
      const { act } = player;
      const isHeld = act?.act === 'pocketing' && act.stage === 'raising';
      assert.equal(holds(handsOf(player), 'paper'), isHeld);
    }
    assert.deepEqual(played.at(-1)?.pose, beside.pose);
  });

  it('opens it on one match, and shuts it', () => {
    const played = acted(withBox, () => ({ told: 'done' }));
    const matchSeen = played.map((player) => holds(handsOf(player), 'wood'));
    const [first, last] = [
      matchSeen.indexOf(true),
      matchSeen.lastIndexOf(true),
    ];
    assert.ok((last - first) * FRAME > 1, 'long enough to be seen');
    assert.ok(matchSeen.slice(first, last).every(Boolean));
    assert.ok(last < played.length - 10, 'shut before it is put away');
  });

  it('is of a match alone where the player has a box', () => {
    const played = acted(withMatch, () => ({ told: 'done' }));
    assert.deepEqual(stagesOf(played), ['reaching', 'asking', 'raising']);
    assert.ok(played.every((player) => !holds(handsOf(player), 'paper')));
    assert.ok(played.some((player) => holds(handsOf(player), 'wood')));
    assert.deepEqual(cuesOf(played), [{ cue: 'match', does: 'comes up' }]);
  });

  it('comes away empty when refused', () => {
    const played = acted(withBox, () => ({ told: 'refused' }));
    assert.deepEqual(stagesOf(played), ['reaching', 'asking', 'withdrawing']);
    assert.deepEqual(cuesOf(played), []);
    assert.ok(played.every((player) => !holds(handsOf(player), 'paper')));
  });

  it('is beyond a small body, and one looking away', () => {
    for (const over of [{ scale: 0.5 }, { yaw: 0 }]) {
      const start = standingAt({ ...beside.pose, ...over });
      const next = play(start, use, FRAME, allOpen, null, withBox);
      assert.equal(next.act, null);
    }
  });
});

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
    const played = through(play(held, use, FRAME, allOpen, null), 0.6, {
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
    const after = lastOf(through(denied, 1.5));
    assert.equal(after.match, null);
    assert.equal(after.thrown?.was.state, 'out');
  });

  it('leaves the hands too full to take a thing', () => {
    const next = play(held, use, FRAME, allOpen, null, withBox);
    assert.equal(next.act, null);
  });
});

describe('lighting a mannequin', () => {
  it('takes a match', () => {
    const next = play(beside, use, FRAME, allOpen, null, withMannequin);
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
    );
    assert.deepEqual(stagesOf(played), [
      'striking',
      'reaching',
      'touching',
      'withdrawing',
    ]);
    const { u, v } = held.pose;
    for (const { pose } of played.slice(0, -1)) {
      assert.deepEqual([pose.u, pose.v], [u, v]);
    }
  });

  it('is given up where the world has no such match', () => {
    const played = acted(
      withMannequin,
      ({ match }) => ({ match: match?.state === 'lit' ? 'denied' : null }),
      held,
    );
    assert.deepEqual(stagesOf(played), ['striking', 'reaching']);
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
    const played = acted(withMannequin, () => ({ told: 'refused' }), lit);
    const after = lastOf(through(lastOf(played), 0.5));
    assert.equal(after.match?.state, 'lit');
    assert.equal(after.thrown, null);
  });

  it('never burns out on the way', () => {
    const late = lastOf(through(lit, MATCH_BURNS_FOR - 1.1));
    const played = acted(withMannequin, () => ({ told: 'refused' }), late);
    assert.ok(played.slice(0, -1).every(({ match }) => match?.state === 'lit'));
  });
});
