import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Quad, Vec3 } from '@/cube/entities/world';

import {
  askedOf,
  type Cue,
  EYE_HEIGHT,
  type Find,
  type Input,
  type Player,
  standingAt,
  STILL,
} from '../../body';
import { type Around, NONE_AROUND, play } from '../../play';
import { allOpen, FRAME, room, use } from '../../play.test-kit';
import { handsOf } from './hands';
import { glowOf } from './matches';

const matchbox: Find = {
  room,
  at: [0.4, 0.16, 0.5],
  yaw: 0.4,
  as: 'matchbox',
};
const chest: Vec3 = [0.35, 0.235, 0.5];

const beside = standingAt({
  ...room,
  u: 0.52,
  v: 0.52,
  eyeAbove: EYE_HEIGHT,
  scale: 1,
  yaw: Math.PI - 0.4,
  elevation: 0,
});

/** Every frame of an act begun by a press with `around` in reach, under what `inputOf` gives each. */
function acted(
  around: Around,
  inputOf: (player: Player) => Partial<Input>,
  start = beside,
): Player[] {
  const played = [play(start, use, FRAME, allOpen, null, around)];
  for (;;) {
    const last = played.at(-1);
    assert.ok(last);
    if (last.act === null) return played;
    assert.ok(played.length < 2000, 'never got there');
    const input = { ...STILL, ...inputOf(last) };
    played.push(play(last, input, FRAME, allOpen, null, around));
  }
}

const stagesOf = (played: readonly Player[]): string[] => {
  const stages = played.flatMap(({ act }) =>
    act !== null && 'stage' in act ? [act.stage] : [],
  );
  return stages.filter((stage, index) => stage !== stages[index - 1]);
};

const cuesOf = (played: readonly Player[]): Cue[] =>
  played.flatMap(({ cues }) => [...cues]);

const holds = (quads: readonly Quad[], surface: Quad['surface']): boolean =>
  quads.some((quad) => quad.surface === surface);

const withBox: Around = { ...NONE_AROUND, find: matchbox };
const withMatch: Around = {
  ...NONE_AROUND,
  find: { ...matchbox, as: 'match' },
};
const withMannequin: Around = { ...NONE_AROUND, chest };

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

const order = (match: Input['match']): Input => ({ ...STILL, match });

/** `player` after `seconds` of `input`, and every frame on the way. */
function through(
  player: Player,
  seconds: number,
  input: Partial<Input> = {},
  around: Around = NONE_AROUND,
): Player[] {
  const played = [player];
  for (let t = 0; t < seconds; t += FRAME) {
    const last = played.at(-1) ?? player;
    const frame = { ...STILL, ...input };
    played.push(play(last, frame, FRAME, allOpen, null, around));
  }
  return played.slice(1);
}

const lastOf = (played: readonly Player[]): Player => {
  const last = played.at(-1);
  assert.ok(last);
  return last;
};

const drawn = play(beside, order('out of the box'), FRAME, allOpen, null);
const held = lastOf(through(drawn, 1));
const struck = through(play(held, use, FRAME, allOpen, null), 0.6);
const lit = lastOf(struck);

describe('a match in the hands', () => {
  it('comes out of the box and is walked about with', () => {
    assert.equal(held.match?.state, 'fresh');
    const walked = lastOf(through(held, 0.5, { walk: 1 }));
    assert.ok(walked.pose.u < held.pose.u - 0.05);
    assert.equal(walked.match?.state, 'fresh');
    assert.ok(holds(handsOf(walked), 'paper'), 'the box in the left hand');
  });

  it('goes back unstruck', () => {
    const back = play(held, order('back in the box'), FRAME, allOpen, null);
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
    const played = through(lit, 20, { walk: 0.2 });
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
    assert.equal(lastOf(played).match, null);
  });

  it('goes out where the world has none', () => {
    const denied = play(lit, order('denied'), FRAME, allOpen, null);
    assert.equal(denied.match?.state, 'out');
    assert.deepEqual(denied.cues, [{ cue: 'match', does: 'goes out' }]);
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

  it('puts the flame to it, asks, and takes it back still burning', () => {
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
    }
  });

  it('never burns out on the way', () => {
    const late = lastOf(through(lit, 13.9));
    const played = acted(withMannequin, () => ({ told: 'refused' }), late);
    assert.ok(played.slice(0, -1).every(({ match }) => match?.state === 'lit'));
  });
});
