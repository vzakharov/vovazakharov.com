import { METRE } from '@/cube/shared/lib/room-shape';

import type { WithStation } from '../../chart';
import type { Crossing, Crossroads, Spot } from '../../line';
import type { GroundPose } from '../../room';
import {
  METRO_FLOOR,
  METRO_SIDE,
  type MetroRoom,
  metroRoomAt,
  type MetroRooms,
  PIT_HALF,
} from './rooms';

/** A station, and the camera over its platform: where it hangs, and which way it looks at rest. */
export type Watched = WithStation & { camera: GroundPose };

/** How far from the middle of the tracks a camera is, in rooms: well back from the edge of the platform. */
const OFF = PIT_HALF + 2.7 * METRE;
/** How near any other track it may be, in rooms: over a platform's floor still. */
const OFF_OTHERS = PIT_HALF + METRE;
/** How far to the tracks it turns from the way they go, in radians. */
const TURNED = 0.3;

/** Columns stand in the corners of rooms: how far a camera keeps from all of them, and how far from any before it, within so much of the way it looks. In rooms and radians. */
const COLUMNS = { off: 0.16, before: 0.45, within: 0.8 };

/** The ways a view is told good by, to either side of its middle, and how far along each, in rooms. */
const LOOKS = [-0.5, -0.25, 0, 0.25, 0.5];
const VIEW_FAR = 12;
/** What a room before it counts for that is no station's: a tunnel is dark. */
const DARK = 0.25;

/** How far apart the rooms are whose stretches of track are asked for, in rooms: each answer is of a square of as many. */
const SQUARE = 8;

const from = ([x, y]: Spot, [dx, dy]: Spot, by: number): Spot => [
  x + dx * by,
  y + dy * by,
];
const apart = ([ax, ay]: Spot, [bx, by]: Spot): number =>
  Math.hypot(ax - bx, ay - by);

const along = (yaw: number): Spot => [Math.cos(yaw), Math.sin(yaw)];

/** The room at a place; null past the floor's sides. */
const roomUnder = (at: Spot): MetroRoom | null => {
  const [x, y] = [Math.floor(at[0]), Math.floor(at[1])];
  return [x, y].every((on) => on >= 0 && on < METRO_SIDE)
    ? metroRoomAt({ x: BigInt(x), y: BigInt(y) })
    : null;
};

/** Whether no column is at a camera `at`, nor right before it as it looks along `yaw`. */
function isClearOfColumns(at: Spot, yaw: number): boolean {
  const [x, y] = at;
  const way = along(yaw);
  return [Math.floor(x), Math.ceil(x)].every((column) =>
    [Math.floor(y), Math.ceil(y)].every((row) => {
      const far = apart(at, [column, row]);
      if (far < COLUMNS.off) return false;
      const ahead = (column - x) * way[0] + (row - y) * way[1];
      return far > COLUMNS.before || ahead < far * Math.cos(COLUMNS.within);
    }),
  );
}

/**
 * Hangs the camera of a station: back from the edge of a platform, turned along
 * the track and to it, where the most of the station is before it. Null for
 * one with no room for a camera.
 */
export function platformCameras({
  groundAt,
  crossroadsOf,
  spansBy,
}: MetroRooms): (
  station: Crossroads,
  trackedAt: readonly Spot[],
) => GroundPose | null {
  /** The tracks no more than a square or so from `spots`. */
  function tracksBy(spots: readonly Spot[]): Crossing[] {
    const found = new Map<string, Crossing>();
    for (const spot of spots) {
      for (const east of [-SQUARE, 0, SQUARE]) {
        for (const south of [-SQUARE, 0, SQUARE]) {
          const room = roomUnder([spot[0] + east, spot[1] + south]);
          for (const { from: on } of room === null ? [] : spansBy(room))
            found.set(on.at.join('/'), on);
        }
      }
    }
    return [...found.values()];
  }

  /** How much of a station is to be seen from `at` along `yaw`: what is open to either side of that way, in rooms. */
  function seenFrom(at: Spot, yaw: number): number {
    let seen = 0;
    for (const look of LOOKS) {
      const way = along(yaw + look);
      for (let far = 1; far <= VIEW_FAR; far += 1) {
        const room = roomUnder(from(at, way, far));
        const ground = room === null ? 'maze' : groundAt(room);
        if (ground === 'maze') break;
        seen += ground === 'station' ? 1 : DARK;
      }
    }
    return seen;
  }

  return (station, trackedAt) => {
    const isOfStation = (at: Spot): boolean => {
      const room = roomUnder(at);
      const of = room === null ? null : crossroadsOf(room);
      return of !== null && of[0] === station[0] && of[1] === station[1];
    };
    const tracks = tracksBy(trackedAt);
    let best: { at: Spot; yaw: number; seen: number } | null = null;
    for (const { at: on, way } of tracks) {
      for (const side of [1, -1]) {
        const at = from(on, [-way[1] * side, way[0] * side], OFF);
        if (!isOfStation(at)) continue;
        if (tracks.some((other) => apart(other.at, at) < OFF_OTHERS)) continue;
        for (const heading of [1, -1]) {
          // Going on, a place to the right of the track has it to the left.
          const yaw =
            Math.atan2(way[1] * heading, way[0] * heading) -
            side * heading * TURNED;
          if (!isClearOfColumns(at, yaw)) continue;
          const seen = seenFrom(at, yaw);
          if (best === null || seen > best.seen) best = { at, yaw, seen };
        }
      }
    }
    if (best === null) return null;
    const { at, yaw } = best;
    const [west, north] = [Math.floor(at[0]), Math.floor(at[1])];
    return {
      n: METRO_FLOOR,
      x: BigInt(west),
      y: BigInt(north),
      u: at[0] - west,
      v: at[1] - north,
      yaw,
    };
  };
}
