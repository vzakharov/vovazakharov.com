import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  type DoorWall,
  doorwayMiddle,
  minus,
  type Quad,
  type Room,
  unit,
  type Vec3,
} from '@/cube/entities/world';

import { settingOf } from '../../setting.test-kit';
import { NOTHING, type PortalsNear } from '../../staging/index.test-only';
import { assertInRoom, playedAt } from './happenings.test-kit';

const setting = settingOf(31);
const N = 7;
/** A door two rooms east and one north of the mannequin's room. */
const PORTAL: DoorWall = { n: N, x: 4n, y: 4n, isEast: true };
const NEAR = () => PORTAL;
/** A search that has answered for no room yet. */
const ANSWERED = new Map<Room, DoorWall | null>();
const UNKNOWN: PortalsNear = (room) => ANSWERED.get(room);

/** The quads of a box: six faces, and the stand's one face before the figure's. */
const boxAt = (quads: readonly Quad[], index: number): Quad[] =>
  quads.slice(1 + 6 * index, 1 + 6 * (index + 1));

const corners = (quads: readonly Quad[]): Vec3[] =>
  quads.flatMap(({ corners: four }) => [...four]);

const middleOf = (points: readonly Vec3[]): Vec3 => {
  let [x, y, z] = [0, 0, 0];
  for (const [px, py, pz] of points) [x, y, z] = [x + px, y + py, z + pz];
  return [x / points.length, y / points.length, z / points.length];
};

/**
 * A bar's long axis toward `end`: from the middle of its four corners
 * farthest from `end` to the middle of its four nearest.
 */
function axisOf(points: readonly Vec3[], end: Vec3): Vec3 {
  const unique = [
    // Faces sharing a corner may compute it a rounding apart.
    ...new Map(
      points.map((point) => [point.map((v) => v.toFixed(9)).join(','), point]),
    ).values(),
  ].toSorted(
    (a, b) => Math.hypot(...minus(a, end)) - Math.hypot(...minus(b, end)),
  );
  return unit(minus(middleOf(unique.slice(0, 4)), middleOf(unique.slice(4))));
}

const sine = (a: Vec3, b: Vec3): number => {
  const [x, y, z] = [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  return Math.hypot(x, y, z);
};

describe('the mannequin', () => {
  it('is not there while the search for a portal has not answered', () => {
    assert.equal(playedAt('mannequin', setting, N, 30, 0, UNKNOWN), NOTHING);
  });

  it('strikes its own poses with no portal near', () => {
    const [early, late] = [10, 70].map(
      (seconds) => playedAt('mannequin', setting, N, seconds).quads,
    );
    assert.equal(early?.length, 37);
    assert.notDeepEqual(early, late);
  });

  it('points its right arm straight at the portal door', () => {
    const door = doorwayMiddle(setting.room, PORTAL);
    for (const seconds of [10, 70, 130]) {
      const { quads } = playedAt('mannequin', setting, N, seconds, 0, NEAR);
      assertInRoom(setting, quads, `pointing at ${seconds} s`);
      const arm = corners(boxAt(quads, 4));
      const toDoor = unit(minus(door, middleOf(arm)));
      assert.ok(
        sine(axisOf(arm, door), toDoor) < 0.02,
        `aimed off at ${seconds} s`,
      );
    }
  });

  it('still takes a new pose of its left arm each minute', () => {
    const [early, late] = [10, 70].map(
      (seconds) => playedAt('mannequin', setting, N, seconds, 0, NEAR).quads,
    );
    assert.notDeepEqual(boxAt(early ?? [], 3), boxAt(late ?? [], 3));
  });
});
