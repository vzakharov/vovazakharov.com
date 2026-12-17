import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { roomKey } from '@/cube/entities/world';
import { arrivedOn } from '@/cube/features/player';
import { samplesOf, voicedOf } from '@/cube/features/sound';

import { footfall, MOVE_MS, moved, nearby, onFloor, shown } from './visitors';

const ear = { ...arrivedOn(66), x: 2n ** 64n, y: 2n ** 64n };
const next = { ...ear, y: ear.y + 1n };
const source = { ...next, room: roomKey(next) };

describe('nearby walkers', () => {
  it('follows hearing and both views, with no nonexistent rooms', () => {
    const far = arrivedOn(5);
    const watched = nearby(
      ear,
      new Map([[roomKey(ear), ear]]),
      new Map([[roomKey(far), far]]),
    );
    assert.ok(watched.has(roomKey(next)));
    assert.ok(watched.has(roomKey(far)));
    assert.ok(!watched.has(roomKey({ ...ear, x: ear.x + 4n })));
    assert.deepEqual([...nearby(arrivedOn(1), new Map()).keys()], ['1/0/0']);
  });
  it('pans an actual footstep with the ear and fades to silence at three room sides', () => {
    const right = footfall(ear, source, 0.4, 'step');
    const left = footfall({ ...ear, yaw: Math.PI }, source, 0.4, 'step');
    const far = footfall(ear, { ...source, y: ear.y + 2n }, 0.4, 'step');
    assert.ok(right && left && far);
    assert.equal(voicedOf(right, 1).stereo, 1);
    assert.equal(voicedOf(left, 1).stereo, -1);
    assert.ok(voicedOf(right, 1).loudness > voicedOf(far, 1).loudness);
    assert.deepEqual(
      samplesOf(right, 'wood', 1, 22_050),
      samplesOf(
        { kind: 'step', strength: 0.4, footing: 'wood' },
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
  it('walks smoothly across a room boundary and settles in place without a stand', () => {
    const before = moved(undefined, { ...ear, room: roomKey(ear), v: 0.98 }, 0);
    const at = { ...source, v: 0.02 };
    const track = moved(before, at, MOVE_MS);
    assert.ok(Math.abs(track.from.v + 0.02) < 1e-8);
    const walking = shown(track, 1.5 * MOVE_MS, 1);
    const still = shown(track, 4 * MOVE_MS, 1);
    assert.equal(still.length, 36);
    assert.notDeepEqual(walking, still);
    assert.deepEqual(still, shown(moved(undefined, at, 0), 4 * MOVE_MS, 1));
    const legs = still.slice(0, 12).flatMap(({ corners }) => corners);
    assert.ok(Math.abs(Math.min(...legs.map((point) => point[1]))) < 1e-8);
    assert.ok(
      Math.abs(
        legs.reduce((sum, point) => sum + point[2], 0) / legs.length - at.v,
      ) < 1e-8,
    );
  });
});
