import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Quad, Vec3 } from '@/cube/entities/world';

import {
  askedOf,
  type Cue,
  EYE_HEIGHT,
  type Find,
  type Input,
  isPoised,
  type Player,
  standingAt,
  STILL,
} from '../../body';
import { type Around, NOTHING, play } from '../../play';
import { allOpen, FRAME, room, use } from '../../play.test-kit';
import { handsOf } from './hands';

const matchbox: Find = {
  room,
  at: [0.4, 0.16, 0.5],
  yaw: 0.4,
  as: 'matchbox',
};
const feet: Vec3 = [0.35, 0, 0.5];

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

const withBox: Around = { ...NOTHING, find: matchbox };
const withMatch: Around = {
  ...NOTHING,
  find: { ...matchbox, as: 'match' },
};
const withMannequin: Around = { ...NOTHING, feet };

const flick: Partial<Input> = { yawBy: 0.08 };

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

describe('lighting a mannequin', () => {
  it('raises, strikes, flares, carries, touches, asks and lowers', () => {
    const played = acted(withMannequin, (player) => ({
      ...(isPoised(player) ? flick : {}),
      told: askedOf(player) === 'light' ? 'done' : null,
    }));
    assert.deepEqual(stagesOf(played), [
      'raising',
      'poised',
      'flaring',
      'carrying',
      'touching',
      'lowering',
    ]);
    assert.deepEqual(cuesOf(played), [
      { cue: 'match', does: 'rasps' },
      { cue: 'match', does: 'flares' },
      { cue: 'match', does: 'goes out' },
    ]);
    const { u, v } = beside.pose;
    for (const { pose } of played) {
      assert.deepEqual([pose.u, pose.v], [u, v], 'its feet rooted');
    }
  });

  it('burns from the strike until it is out', () => {
    const played = acted(withMannequin, (player) => ({
      ...(isPoised(player) ? flick : {}),
      told: askedOf(player) === 'light' ? 'refused' : null,
    }));
    for (const player of played) {
      const { act } = player;
      // A rasping match throws sparks, which are cut of the same paper.
      if (act?.act !== 'striking' || act.stage === 'poised') continue;
      assert.equal(holds(handsOf(player), 'flame'), act.match === 'lit');
    }
    const out = played.find(
      ({ act }) => act?.act === 'striking' && act.match === 'out',
    );
    assert.ok(out?.act?.act === 'striking' && out.act.stage === 'lowering');
  });

  it('asks nothing, and strikes nothing, until the hand does', () => {
    let frames = 0;
    const played = acted(withMannequin, () => {
      frames += 1;
      return frames < 600 ? { yawBy: 0.01 } : { walk: 1 };
    });
    assert.ok(played.every((player) => askedOf(player) === null));
    assert.deepEqual(stagesOf(played), ['raising', 'poised', 'lowering']);
    assert.ok(played.every((player) => !holds(handsOf(player), 'flame')));
  });

  it('strikes by the key pressed again', () => {
    const played = acted(withMannequin, (player) => ({
      use: isPoised(player),
      told: 'done',
    }));
    assert.ok(stagesOf(played).includes('flaring'));
    assert.deepEqual(cuesOf(played)[0], { cue: 'match', does: 'rasps' });
  });

  it('turns to the mannequin with no jump', () => {
    const played = acted(withMannequin, () => ({ ...flick, told: 'done' }));
    for (const [index, { pose }] of played.entries()) {
      const before = played[index - 1]?.pose ?? beside.pose;
      assert.ok(Math.abs(pose.yaw - before.yaw) < 0.08);
      assert.ok(Math.abs(pose.elevation - before.elevation) < 0.08);
    }
  });
});
