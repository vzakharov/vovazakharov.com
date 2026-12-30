import assert from 'node:assert/strict';

import { CEILING_HEIGHT } from '@/cube/shared/lib/room-shape';
import {
  type InRoom,
  isPast,
  type Quad,
  type Setting,
  WALL_HALF,
} from '@/cube/entities/world';

import { isWalledAt, SIDE_FRAMES, SIDES } from '../../solid';
import {
  BEGAN,
  chancesOf,
  type Happening,
  HAPPENING_KINDS,
  type HappeningKind,
  lastsOf,
  NONE_NEAR,
  type PortalsNear,
} from '../../staging/index.test-only';
import { ACTS } from './happening';

const SLACK = 1e-9;

/** Whether a point of `setting`'s room over `at` is in one of its walls, or past it. */
function isInWalls(setting: Setting, at: InRoom): boolean {
  const { cuts } = setting;
  const isPastSide = SIDES.some((side) => {
    const { base, along, into } = SIDE_FRAMES[side];
    const [east, south] = [at.u - base[0], at.v - base[2]];
    const wall = isWalledAt(setting, side, east * along[0] + south * along[2])
      ? WALL_HALF
      : 0;
    return east * into[0] + south * into[2] < wall - SLACK;
  });
  return (
    isPastSide ||
    SIDES.some(
      (corner) => cuts[corner] && isPast(at, corner, WALL_HALF - SLACK),
    )
  );
}

/** Fails unless every corner of `quads` is inside `setting`'s room. */
export function assertInRoom(
  setting: Setting,
  quads: readonly Quad[],
  what: string,
): void {
  const { room } = setting;
  for (const quad of quads) {
    assert.equal(quad.room, room, `${what}: a quad of another room`);
    for (const [x, y, z] of quad.corners) {
      assert.ok(
        !isInWalls(setting, { u: x, v: z }),
        `${what}: ${x}, ${z} is in a wall of the room or past it`,
      );
      assert.ok(
        y >= -SLACK && y <= CEILING_HEIGHT + SLACK,
        `${what}: y = ${y} is outside the room`,
      );
    }
    assert.ok(
      Math.abs(Math.hypot(...quad.normal) - 1) < 1e-6,
      `${what}: a normal that is not of length 1`,
    );
  }
}

/** The chances `kind` draws in `beat`, and how long they make it last. */
function runOf(kind: HappeningKind, setting: Setting, n: number, beat: number) {
  const chance = chancesOf(setting, n, HAPPENING_KINDS[kind].pace, beat);
  return { chance, lastsFor: lastsOf(kind, chance('lasts')) };
}

/**
 * `kind` played in `setting`'s room on floor `n` with the chances of `beat`,
 * `seconds` into its run — or, under zero, that long before its end.
 */
export function playedAt(
  kind: HappeningKind,
  setting: Setting,
  n: number,
  seconds: number,
  beat = 0,
  portalNear: PortalsNear = NONE_NEAR,
): Happening {
  const { chance, lastsFor } = runOf(kind, setting, n, beat);
  return ACTS[kind]({
    setting,
    n,
    sinceEpoch: BEGAN,
    lastsFor,
    age: seconds < 0 ? lastsFor + seconds : seconds,
    chance,
    portalNear,
  });
}

/** `playedAt`, `share` of the way through the act's run. */
export function played(
  kind: HappeningKind,
  setting: Setting,
  n: number,
  share: number,
  beat = 0,
): Happening {
  const { lastsFor } = runOf(kind, setting, n, beat);
  return playedAt(kind, setting, n, share * lastsFor, beat);
}
