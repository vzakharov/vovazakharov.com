import { METRE } from '@/cube/shared/lib/room-shape';

import type { WithStation } from '../../chart';
import type { Wall } from '../../floor';
import type { Crossing, Crossroads, Spot } from '../../line';
import type { Cell, GroundPose } from '../../room';
import {
  METRO_FLOOR,
  METRO_SIDE,
  type MetroRoom,
  metroRoomAt,
  type MetroRooms,
  TRACK_CLEAR,
} from './rooms';

/** A station, and the camera over its platform: where it hangs, and which way it looks at rest. */
export type Watched = WithStation & { camera: GroundPose };

/** How far from the middle of the tracks a camera is, in rooms: well back from the edge of the platform. */
const OFF = TRACK_CLEAR + 2.7 * METRE;
/** How near any other track it may be, in rooms: over a platform's floor still. */
const OFF_OTHERS = TRACK_CLEAR + METRE;
/** How far to the tracks it turns from the way they go, in radians. */
const TURNED = 0.3;

/** Columns stand in the corners of rooms: how far a camera keeps from all of them, and how far from any before it, within so much of the way it looks. In rooms and radians. */
const COLUMNS = { off: 0.16, before: 0.45, within: 0.8 };

/** How far it keeps from any wall, in rooms. */
const OFF_WALLS = 0.12;

/** Where across its room, from the north, the middles of a station's rows of lamps are, and how far from them a camera hangs: clear of the widest that `station.wgsl` draws. In rooms. */
const LAMPS = { rows: [0.25, 0.75], off: 0.15 };

/** The ways a view is told good by, to either side of its middle, and how far along each, in rooms. */
const LOOKS = [-0.5, -0.25, 0, 0.25, 0.5];
const VIEW_FAR = 12;
/** How far apart the points are that a view is followed by, in rooms. */
const STRIDE = 0.25;
/** What a room before it counts for that is no station's: a tunnel is dark. */
const DARK = 0.25;

/** How far to each side of a station's own spots its tracks are asked for, in rooms: each answer is of a whole square, wider than that. */
const ABOUT = 8;

const from = ([x, y]: Spot, [dx, dy]: Spot, by: number): Spot => [
  x + dx * by,
  y + dy * by,
];
const apart = ([ax, ay]: Spot, [bx, by]: Spot): number =>
  Math.hypot(ax - bx, ay - by);

const along = (yaw: number): Spot => [Math.cos(yaw), Math.sin(yaw)];

const floored = ([x, y]: Spot): Spot => [Math.floor(x), Math.floor(y)];
const cellOfSpot = ([x, y]: Spot): Cell => ({ x: BigInt(x), y: BigInt(y) });

/** The room at a place; null past the floor's sides. */
const roomUnder = (at: Spot): MetroRoom | null => {
  const place = floored(at);
  return place.every((on) => on >= 0 && on < METRO_SIDE)
    ? metroRoomAt(cellOfSpot(place))
    : null;
};

/** Whether what hangs from the ceiling `at` a place hangs from no lamp. */
const isClearOfLamps = ([, y]: Spot): boolean =>
  LAMPS.rows.every((row) => Math.abs((y % 1) - row) > LAMPS.off);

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
 * one with no room for a camera. `isOpen` says whether nothing stands where a
 * wall might.
 */
export function platformCameras(
  { groundAt, crossroadsOf, spansBy }: MetroRooms,
  isOpen: (wall: Wall) => boolean,
): (station: Crossroads, trackedAt: readonly Spot[]) => GroundPose | null {
  /** The tracks about `spots`. */
  function tracksBy(spots: readonly Spot[]): Crossing[] {
    const found = new Map<string, Crossing>();
    for (const spot of spots) {
      for (const east of [-ABOUT, 0, ABOUT]) {
        for (const south of [-ABOUT, 0, ABOUT]) {
          const room = roomUnder([spot[0] + east, spot[1] + south]);
          for (const { from: on } of room === null ? [] : spansBy(room))
            found.set(on.at.join('/'), on);
        }
      }
    }
    return [...found.values()];
  }

  /** Whether no wall is between two places, in one room or in two side by side. */
  function isOpenBetween(one: Spot, other: Spot): boolean {
    if (roomUnder(other) === null) return false;
    const [[x, y], [i, j]] = [floored(one), floored(other)];
    return (
      (x === i ||
        isOpen({ across: 'east', ...cellOfSpot([Math.min(x, i), y]) })) &&
      (y === j ||
        isOpen({ across: 'south', ...cellOfSpot([i, Math.min(y, j)]) }))
    );
  }

  const isClearOfWalls = (at: Spot): boolean =>
    [0, 1, 2, 3].every((side) =>
      isOpenBetween(at, from(at, along((side * Math.PI) / 2), OFF_WALLS)),
    );

  /** How far there is to see from `at` along `way`, in rooms, a tunnel's counting for less. */
  function seenAlong(at: Spot, way: Spot): number {
    let seen = 0;
    let here = at;
    for (let far = STRIDE; far <= VIEW_FAR; far += STRIDE) {
      const next = from(at, way, far);
      const room = isOpenBetween(here, next) ? roomUnder(next) : null;
      if (room === null) break;
      seen += STRIDE * (groundAt(room) === 'station' ? 1 : DARK);
      here = next;
    }
    return seen;
  }

  /** How much of a station is to be seen from `at`, looking along `yaw` and to either side. */
  const seenFrom = (at: Spot, yaw: number): number =>
    LOOKS.reduce((seen, look) => seen + seenAlong(at, along(yaw + look)), 0);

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
        if (!isOfStation(at) || !isClearOfLamps(at)) continue;
        if (tracks.some((other) => apart(other.at, at) < OFF_OTHERS)) continue;
        if (!isClearOfWalls(at)) continue;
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
    const [west, north] = floored(at);
    return {
      n: METRO_FLOOR,
      ...cellOfSpot([west, north]),
      u: at[0] - west,
      v: at[1] - north,
      yaw,
    };
  };
}
