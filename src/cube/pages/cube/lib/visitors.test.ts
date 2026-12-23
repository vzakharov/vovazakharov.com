import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { themeOf } from '@/cube/entities/theme';
import { roomKey } from '@/cube/entities/world';
import { someoneAt } from '@/cube/features/happenings';
import { arrivedOn } from '@/cube/features/player';
import { samplesOf, voicedOf } from '@/cube/features/sound';

import {
  bodyOn,
  footfall,
  MOVE_MS,
  moved,
  nearby,
  onFloor,
  throughSlabs,
  type Track,
} from './visitors';

const ear = { ...arrivedOn(66), x: 2n ** 64n, y: 2n ** 64n };
/** The figure `track` draws at `now`, on a clock standing still. */
const shown = (track: Track, now: number) => someoneAt(bodyOn(track, now), 0);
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
describe('nearby walkers', () => {
  it('includes rooms in earshot and rooms seen directly or through a portal', () => {
    const far = arrivedOn(7);
    const watched = nearby(
      ear,
      new Map([[roomKey(ear), ear]]),
      new Map([[roomKey(far), far]]),
    );
    assert.ok(watched.has(roomKey(next)));
    assert.ok(watched.has(roomKey(far)));
    assert.ok(!watched.has(roomKey({ ...ear, x: ear.x + 4n })));
  });
  it('starts on floor 7 and excludes earlier floors through holes and portals', () => {
    const solo = arrivedOn(6);
    const shared = arrivedOn(7);
    const view = new Map([
      [roomKey(solo), solo],
      [roomKey(shared), shared],
    ]);
    assert.equal(nearby(solo, view, view).size, 0);
    const watched = nearby(shared, view, view);
    assert.ok(watched.has(roomKey(shared)));
    assert.ok(!watched.has(roomKey(solo)));
  });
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
  it('listens across only the adjacent slabs, skipping rooms already watched', () => {
    const solo = arrivedOn(5);
    const six = arrivedOn(6);
    const seven = arrivedOn(7);
    const eight = arrivedOn(8);
    assert.equal(throughSlabs(solo, new Map()).size, 0);
    const under = throughSlabs(six, new Map());
    assert.ok(under.has('7/1/1'));
    assert.ok(under.has('7/7/7'));
    assert.ok(!under.has('7/8/0'));
    assert.ok(!under.has('5/0/0'));
    const both = throughSlabs(seven, new Map([[roomKey(eight), eight]]));
    assert.ok(both.has('6/0/0'));
    assert.ok(!both.has('8/0/0'));
    assert.ok(both.has('8/1/1'));
    assert.ok(
      [...throughSlabs(ear, new Map()).values()].every(({ n }) => n === 65),
    );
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
    const tracks = new Set([walking, below]);
    const positions = () => [...onFloor(tracks, ear.n, 1.5 * MOVE_MS)];
    assert.deepEqual(positions(), [{ ...source, u: 0.5 }]);
    tracks.delete(walking);
    assert.deepEqual(positions(), []);
  });
  it('walks smoothly across a room boundary and settles in place', () => {
    const before = moved(undefined, { ...ear, room: roomKey(ear), v: 0.98 }, 0);
    const at = { ...source, v: 0.02 };
    const track = moved(before, at, MOVE_MS);
    assert.ok(Math.abs(track.from.v + 0.02) < 1e-8);
    const walking = shown(track, 1.5 * MOVE_MS);
    const still = shown(track, 6 * MOVE_MS);
    assert.equal(still.length, 36);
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
    const being = { state: 'hunting', since: 0 } as const;
    const track = moved(undefined, source, 0, { being });
    const near = { ...ear, x: ear.x + 1n };
    const { watches } = bodyOn(track, 0, [
      { ...ear, x: ear.x + 3n },
      near,
      { ...source, n: 65 },
    ]);
    assert.deepEqual(watches, [1 + near.u, near.eyeAbove, near.v - 1]);
    assert.equal(bodyOn(moved(undefined, source, 0), 0, [near]).watches, null);
  });
});
