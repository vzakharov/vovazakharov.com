import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  groundAt,
  isOnBed,
  isOnSleepers,
  type Spotted,
} from '@/cube/entities/world';
import { METRO_FLOOR } from '@/cube/entities/world/index.test-only';

import { plantedWalls } from '../../body';
import {
  EYE_HEIGHT,
  isStanding,
  type Player,
  standingAt,
  STILL,
} from '../../body/index.test-only';
import { play } from './play';
import { ahead, FRAME } from './play.test-kit';

/** A straight stretch of tunnel: where its track is, the stones beside it, and which way both go. */
const TRACK: Spotted = {
  n: METRO_FLOOR,
  x: 264_345n,
  y: 261_290n,
  u: 0.95,
  v: 0.5,
};
const SOUTH = Math.PI / 2;

const standing = (at: Spotted, yaw: number): Player =>
  standingAt({
    ...at,
    yaw,
    elevation: 0,
    scale: 1,
    eyeAbove: EYE_HEIGHT + groundAt(plantedWalls, at),
  });

/** `frames` frames of running on from `start`, then a second and a half of standing still. */
function run(start: Player, frames: number): Player[] {
  const out = [start];
  for (let nth = 0; nth < frames + 90; nth += 1) {
    const last = out.at(-1);
    assert.ok(last);
    const input = nth < frames ? ahead : STILL;
    out.push(play(last, input, FRAME, plantedWalls, null));
  }
  return out;
}

const slidesIn = (played: readonly Player[]) =>
  played.filter(({ cues }) => cues.some(({ cue }) => cue === 'slip'));

const heightOf = ({ pose }: Player): number =>
  pose.eyeAbove - groundAt(plantedWalls, pose);

describe('play, a walk along a track', () => {
  const played = run(standing(TRACK, SOUTH), 600);

  it('slides a foot now and then, each with its own step', () => {
    const slid = slidesIn(played);
    assert.ok(slid.length > 0, `${slid.length} slides`);
    for (const { cues, pose } of slid) {
      assert.ok(isOnSleepers(plantedWalls, pose));
      assert.deepEqual(
        cues.map(({ cue }) => cue),
        ['step', 'slip'],
      );
    }
    assert.ok(played.every((player) => isStanding(player)));
  });

  it('slows and lowers the body that slid, and has it level and whole again', () => {
    const nth = played.findIndex(({ cues }) =>
      cues.some(({ cue }) => cue === 'slip'),
    );
    const after = played.slice(nth, nth + 60);
    assert.ok(
      Math.min(...after.map((player) => heightOf(player))) < EYE_HEIGHT * 0.97,
    );
    const last = played.at(-1);
    assert.ok(last);
    assert.deepEqual(last.slips, []);
    assert.ok(Math.abs(heightOf(last) - EYE_HEIGHT) < 1e-9);
  });

  it('leaves a body on the platform alone', () => {
    const platform = { ...TRACK, u: 0.05 };
    assert.ok(!isOnBed(plantedWalls, platform));
    const strolled = run(standing(platform, SOUTH), 240);
    assert.ok(strolled.some(({ cues }) => cues.length > 0));
    assert.ok(strolled.every(({ slips }) => slips.length === 0));
  });
});
