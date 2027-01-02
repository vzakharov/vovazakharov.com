import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { pick } from '@/kernel/shared/lib/collections';

import { themeOf } from '@/cube/entities/theme';
import { arrivedOn, roomAt, roomKey } from '@/cube/entities/world';
import { someoneAt } from '@/cube/features/happenings';
import { samplesOf, voicedOf } from '@/cube/features/sound';

import {
  bodyOn,
  footfall,
  MOVE_MS,
  moved,
  onFloor,
  type Track,
} from './visitors';

const ear = { ...arrivedOn(66), x: 2n ** 64n, y: 2n ** 64n };
/** The figure `track` draws at `now`, on a clock standing still. */
const shown = (track: Track, now: number) => someoneAt(bodyOn(track, now), 0);
/** What the body `track` follows has on it at `now`. */
const onIt = (track: Track, now: number) =>
  pick(bodyOn(track, now), 'badge', 'struck');
const next = { ...ear, y: ear.y + 1n };
const source = { ...next, room: roomKey(next) };

/** A walker taken south `each` room sides a move for `moves` moves, the last on its `lands`th footfall. */
const taken = (each: number, moves: number, lands?: number) => {
  let track = moved(undefined, { ...source, v: 0.02 }, 0);
  for (let move = 1; move <= moves; move += 1) {
    const step =
      move === moves && lands !== undefined
        ? { step: { count: lands, strength: 1 } }
        : {};
    track = moved(
      track,
      { ...source, v: 0.02 + each * move },
      move * MOVE_MS,
      step,
    );
  }
  return track;
};
describe('bodyOn', () => {
  it('has a body past a slanted wall on the floor it stands on', () => {
    const room = '7/30/21';
    const at = { ...source, ...roomAt(room), room, u: 0.1, v: 0.9 };
    const body = bodyOn(moved(undefined, at, 0), 0);
    assert.equal(roomKey(body.room), '7/29/21');
    const [u, , v] = body.feet;
    assert.ok(Math.abs(u - 1.1) < 1e-9 && Math.abs(v - 0.9) < 1e-9);
  });
});

describe('nearby walkers', () => {
  it('pans an actual footstep with the ear and fades to silence at three room sides', () => {
    const right = footfall(ear, source, 0.4, 'step');
    const left = footfall({ ...ear, yaw: Math.PI }, source, 0.4, 'step');
    const far = footfall(ear, { ...source, y: ear.y + 2n }, 0.4, 'step');
    assert.ok(right && left && far);
    assert.equal(voicedOf(right, 1).stereo, 1);
    assert.equal(voicedOf(left, 1).stereo, -1);
    assert.ok(voicedOf(right, 1).loudness > voicedOf(far, 1).loudness);
    const { footing } = themeOf(source.n).sound;
    assert.deepEqual(
      samplesOf(right, 'tile', 1, 22_050),
      samplesOf(
        {
          kind: 'step',
          strength: 0.4,
          footing,
        },
        'wood',
        1,
        22_050,
      ),
    );
    assert.equal(
      footfall(ear, { ...source, y: ear.y + 3n }, 1, 'too far'),
      null,
    );
    assert.equal(footfall(ear, { ...source, n: 65 }, 1, 'above'), null);
  });
  it('places steps above and below in the listener’s frame even on deep floors', () => {
    const upper = {
      ...arrivedOn(65),
      x: ear.x / 2n,
      y: ear.y / 2n,
      u: 0.25,
      v: 0.25,
    };
    const up = footfall(ear, { ...upper, room: roomKey(upper) }, 1, 'up');
    const down = footfall(upper, { ...ear, room: roomKey(ear) }, 1, 'down');
    assert.ok(up && down);
    const high = voicedOf(down, 1);
    const low = voicedOf(up, 1);
    assert.ok(high.playbackRate > 1 && low.playbackRate < 1);
    assert.ok(high.spatial && low.spatial);
    assert.ok(high.spatial.muffled && low.spatial.muffled);
    assert.equal(high.spatial.position[0], 0);
    assert.ok(high.spatial.position[1] < 0 && low.spatial.position[1] > 0);
    const turned = footfall({ ...upper, yaw: Math.PI }, source, 1, 'down');
    assert.ok(turned);
    assert.ok((voicedOf(turned, 1).spatial?.position[0] ?? 0) < 0);
  });
  it('distinguishes ahead from behind, reversing as the listener turns', () => {
    const east = { ...ear, x: ear.x + 1n };
    const walker = { ...east, room: roomKey(east) };
    const front = footfall(ear, walker, 1, 'front');
    const back = footfall({ ...ear, yaw: Math.PI }, walker, 1, 'back');
    assert.ok(front && back);
    const ahead = voicedOf(front, 1).spatial;
    const behind = voicedOf(back, 1).spatial;
    assert.ok(ahead && behind);
    assert.equal(ahead.position[2], -1);
    assert.equal(behind.position[2], 1);
    assert.equal(behind.muffled, false);
  });
  it('uses the size of both players and the surface beneath the walker', () => {
    const six = { ...arrivedOn(6), u: 0.25, v: 0.25, room: '6/0/0' };
    const seven = { ...arrivedOn(7), room: '7/0/0' };
    const down = footfall(six, seven, 1, 'down');
    const up = footfall(seven, six, 1, 'up');
    const small = footfall(seven, { ...seven, scale: 0.5 }, 1, 'small');
    const normal = footfall(seven, seven, 1, 'normal');
    assert.ok(up && down && small && normal);
    assert.ok(voicedOf(small, 1).playbackRate > 1);
    assert.equal(voicedOf(small, 0.5).playbackRate, 1);
    assert.ok(voicedOf(normal, 0.5).playbackRate < 1);
    assert.equal(voicedOf(normal, 1).spatial?.muffled, false);
    assert.ok(voicedOf(up, 1).loudness < voicedOf(normal, 1).loudness);
    assert.deepEqual(
      samplesOf(down, themeOf(6).sound.footing, 1, 22_050),
      samplesOf(normal, themeOf(7).sound.footing, 1, 22_050),
    );
    assert.equal(footfall(six, six, 1, 'same'), null);
    assert.equal(footfall(arrivedOn(5), six, 1, 'early'), null);
    assert.equal(footfall(arrivedOn(8), six, 1, 'far'), null);
  });
  it('maps only current-floor walkers and follows their interpolated position', () => {
    const prior = moved(undefined, { ...source, u: 0.4 }, 0);
    const walking = moved(prior, { ...source, u: 0.6 }, MOVE_MS);
    const below = moved(undefined, { ...source, n: 65 }, 0);
    const being = { state: 'hunting', since: 0, seed: 1 } as const;
    const revenant = moved(undefined, source, 0, { being });
    const tracks = new Set([walking, below, revenant]);
    const positions = () => [...onFloor(tracks, ear.n, 1.5 * MOVE_MS)];
    assert.deepEqual(positions(), [{ ...source, u: 0.5 }]);
    tracks.delete(walking);
    assert.deepEqual(positions(), []);
  });
  it('keeps what a body was last told of with on it, as it walks and as it snaps', () => {
    const worn = { badge: 'Mey Buzbof', struck: 1000 };
    const told = moved(undefined, source, 0, worn);
    const on = moved(told, { ...source, u: 0.6 }, MOVE_MS, worn);
    assert.deepEqual([onIt(told, 0), onIt(on, MOVE_MS)], [worn, worn]);
    assert.deepEqual(onIt(moved(on, source, 2 * MOVE_MS), 0), {
      badge: undefined,
      struck: undefined,
    });
  });
  it('walks smoothly across a room boundary and settles in place', () => {
    const before = moved(undefined, { ...ear, room: roomKey(ear), v: 0.98 }, 0);
    const at = { ...source, v: 0.02 };
    const track = moved(before, at, MOVE_MS);
    assert.ok(Math.abs(track.from.v + 0.02) < 1e-8);
    const walking = shown(track, 1.5 * MOVE_MS);
    const still = shown(track, 6 * MOVE_MS);
    const boxes = someoneAt(bodyOn(track, 6 * MOVE_MS), 0, true);
    assert.equal(boxes.length, 36, 'each limb is straight');
    assert.notDeepEqual(walking, still);
    assert.deepEqual(still, shown(moved(undefined, at, 0), 6 * MOVE_MS));
    const legs = still.slice(0, 12).flatMap(({ corners }) => corners);
    assert.ok(Math.abs(Math.min(...legs.map((point) => point[1]))) < 1e-8);
    assert.ok(
      Math.abs(
        legs.reduce((sum, point) => sum + point[2], 0) / legs.length - at.v,
      ) < 1e-8,
    );
  });

  it('steps by the ground covered, and stands when none is', () => {
    const phaseOf = (track: Track, now: number) =>
      bodyOn(track, now).going.footfalls;
    const walk = taken(0.028, 20);
    const covered = phaseOf(walk, 21 * MOVE_MS);
    assert.ok(Math.abs(covered - (0.028 * 20) / 0.15) < 0.1, `${covered}`);
    assert.equal(phaseOf(walk, 90 * MOVE_MS), covered);
    assert.equal(bodyOn(walk, 90 * MOVE_MS).going.swiftness, 0);
    assert.ok(
      Math.abs(bodyOn(walk, 21 * MOVE_MS).going.swiftness - 0.28) < 0.01,
    );
    assert.ok(bodyOn(taken(0.07, 12), 13 * MOVE_MS).going.swiftness > 0.62);
  });
  it('has no foot fall for the ground a leap skips', () => {
    const walk = taken(0.028, 20);
    const now = 20.5 * MOVE_MS;
    const { footfalls } = bodyOn(walk, now).going;
    for (const to of [
      { ...source, x: source.x + 9n },
      { ...source, n: 65 },
    ]) {
      const leapt = moved(walk, to, now);
      for (const later of [now, now + MOVE_MS])
        assert.equal(bodyOn(leapt, later).going.footfalls, footfalls);
    }
  });
  it('lands the foot a counted footfall names', () => {
    const track = taken(0.028, 20, 7);
    const { footfalls: phase } = bodyOn(track, 21 * MOVE_MS).going;
    assert.ok(Math.abs((((phase - 7) % 2) + 2) % 2) < 1e-9, `${phase}`);
  });
  it('keeps a being’s eyes on the nearest player on its floor', () => {
    const being = { state: 'hunting', since: 0, seed: 1 } as const;
    const track = moved(undefined, source, 0, { being });
    const near = { ...ear, x: ear.x + 1n };
    const players = new Map([
      ['far', { ...ear, x: ear.x + 3n }],
      ['near', near],
      ['under', { ...source, n: 65 }],
    ]);
    const { watches } = bodyOn(track, 0, players);
    assert.deepEqual(watches, [1 + near.u, near.eyeAbove, near.v - 1]);
    const player = moved(undefined, source, 0);
    assert.equal(bodyOn(player, 0, players).watches, null);
  });
  it('keeps a revenant’s eyes on its prey alone, near or far', () => {
    const far = { ...ear, x: ear.x + 9n };
    const players = new Map([
      ['near', ear],
      ['far', far],
      ['under', { ...source, n: 65 }],
    ]);
    const eyesOf = (prey: string) => {
      const being = { state: 'hunting', since: 0, seed: 1, prey } as const;
      const revenant = moved(undefined, source, 0, { being });
      return bodyOn(revenant, 0, players).watches;
    };
    assert.deepEqual(eyesOf('far'), [9 + far.u, far.eyeAbove, far.v - 1]);
    assert.equal(eyesOf('under'), null);
    assert.equal(eyesOf('nobody the page knows'), null);
  });
});
