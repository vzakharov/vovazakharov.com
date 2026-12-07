/**
 * Shoots the mannequin of `/cube` on the dev server: in a room with a portal
 * door within `POINTS_WITHIN` rooms, side-on to where it points and from
 * behind it, in its first pose and a minute on; then in a room with none
 * near, posing as it likes, a minute apart. Each room is the first of its
 * floor found holding a mannequin within a week from a fixed instant.
 *
 *   pnpm mannequin:cube                 # frames to tmp/cube/mannequin/
 *   pnpm mannequin:cube --out <dir>     # frames there instead
 *   pnpm mannequin:cube --floor 7       # that floor instead
 */

import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

import {
  doorwayMiddle,
  type InRoomOf,
  maze,
  mazeDoored,
  planted,
  portalNear,
  portalsOf,
  type Pose,
  type Posed,
  type Room,
  settingOf,
  traits,
  type Vec3,
} from '@/cube/entities/world';
import {
  mannequinFeet,
  playing,
  POINTS_WITHIN,
  POSE_HELD,
} from '@/cube/features/happenings';
import { EYE_HEIGHT } from '@/cube/features/player';

import { withCubePage } from './lib/cube-page';

import { flag } from '@/kernel/scripts/lib/argv';
import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';
import { inTurn } from '@/scene/scripts/lib/in-turn';

const FRAMES = path.resolve(
  flag('out') ?? path.join(REPO_ROOT, 'tmp/cube/mannequin'),
);

const FLOOR = Number(flag('floor') ?? '12');

/** The instant the search starts at, in seconds since the epoch. */
const FROM = 29_000_000 * 60;

/** How far on from `FROM` a mannequin is looked for, in seconds. */
const SEARCH = 7 * 24 * 3600;

/** How often in that span the search looks, in seconds: shorter than any mannequin stays. */
const STEP = 120;

/** How far into its stay the mannequin is first shot, in seconds. */
const SETTLED = 20;

/** How far from the mannequin's stand the eye stands, in room sides. */
const AWAY = 0.4;

/** How far in from a wall the eye keeps, in room sides. */
const WALL_GAP = 0.04;

/** How long the page gets to hear back from its portal worker, in milliseconds. */
const ANSWER_MS = 2000;

const rolled = maze(planted.seed);
const walls = mazeDoored(rolled);
const roomTraits = traits(planted.seed);

/** A mannequin found: its room, when it came, and where it stands. */
type Found = InRoomOf & { came: number; feet: Vec3 };

/** The first of `rooms` a mannequin stands in during the search. */
function firstWith(rooms: Iterable<Room>): Found {
  for (const room of rooms) {
    const setting = settingOf(walls, roomTraits, room, null);
    for (let at = FROM; at < FROM + SEARCH; at += STEP) {
      const plan = playing(setting, room.n, 'lingering', at);
      if (plan?.kind === 'mannequin') {
        return {
          room,
          came: plan.sinceEpoch,
          feet: mannequinFeet(plan.chance),
        };
      }
    }
  }
  throw new Error(
    `No mannequin stands in the rooms searched on floor ${String(FLOOR)}`,
  );
}

/** The rooms within `POINTS_WITHIN` of floor `FLOOR`'s portals. */
function* nearPortals(): Generator<Room> {
  for (const { wall } of portalsOf(rolled, FLOOR)) {
    for (let dx = -POINTS_WITHIN; dx <= POINTS_WITHIN; dx += 1) {
      for (let dy = -POINTS_WITHIN; dy <= POINTS_WITHIN; dy += 1) {
        yield { n: FLOOR, x: wall.x + BigInt(dx), y: wall.y + BigInt(dy) };
      }
    }
  }
}

/** Rooms of floor `FLOOR` with no portal within `POINTS_WITHIN`. */
function* farFromPortals(): Generator<Room> {
  for (let x = 0n; x < 64n; x += 1n) {
    for (let y = 0n; y < 64n; y += 1n) {
      const room = { n: FLOOR, x, y };
      if (portalNear(rolled, room, POINTS_WITHIN) === null) yield room;
    }
  }
}

const inside = (at: number): number =>
  Math.min(1 - WALL_GAP, Math.max(WALL_GAP, at));

/** An eye in `room` at `[u, v]` across its floor, looking at `at`. */
function eyeOn(room: Room, [u, v]: readonly [number, number], at: Vec3): Pose {
  const [eu, ev] = [inside(u), inside(v)];
  return {
    ...room,
    u: eu,
    v: ev,
    eyeAbove: EYE_HEIGHT,
    scale: 1,
    yaw: Math.atan2(at[2] - ev, at[0] - eu),
    elevation: -0.25,
  };
}

/** Across the floor from `from` toward `to`, as a unit step. */
function headingOf(from: Vec3, to: Vec3): readonly [number, number] {
  const [du, dv] = [to[0] - from[0], to[2] - from[2]];
  const length = Math.hypot(du, dv);
  return [du / length, dv / length];
}

/** How far `[u, v]` lies outside the part of the floor the eye keeps to. */
const cramped = ([u, v]: readonly [number, number]): number =>
  Math.abs(u - inside(u)) + Math.abs(v - inside(v));

/** The eye `AWAY` to the side of `feet`, square to `toward`, on the side with more room. */
function sideOn(room: Room, feet: Vec3, toward: Vec3): Pose {
  const [du, dv] = headingOf(feet, toward);
  const left: [number, number] = [feet[0] - dv * AWAY, feet[2] + du * AWAY];
  const right: [number, number] = [feet[0] + dv * AWAY, feet[2] - du * AWAY];
  return eyeOn(room, cramped(left) <= cramped(right) ? left : right, feet);
}

/** The eye `AWAY` behind `feet`, looking past it toward `toward`. */
function behind(room: Room, feet: Vec3, toward: Vec3): Pose {
  const [du, dv] = headingOf(feet, toward);
  return eyeOn(room, [feet[0] - du * AWAY, feet[2] - dv * AWAY], toward);
}

const pointing = firstWith(nearPortals());
const pointedAt = portalNear(rolled, pointing.room, POINTS_WITHIN);
if (pointedAt === null) throw new Error('The room found has no portal near');
const doorway = doorwayMiddle(pointing.room, pointedAt);
const posing = firstWith(farFromPortals());
const said = (value: unknown): string =>
  JSON.stringify(value, (_, member: unknown) =>
    typeof member === 'bigint' ? String(member) : member,
  );
process.stdout.write(
  `pointing: ${said(pointing)} at ${said(pointedAt)}\nposing: ${said(posing)}\n`,
);

/** Straight south across the room, which the posing mannequin is shot square to. */
const SOUTH: Vec3 = [0.5, 0, 2];

/** A frame: its name, the instant, in seconds since the epoch, and the eye. */
type Shot = Posed & { what: string; instant: number };

const SHOTS: readonly Shot[] = [
  {
    what: 'pointing-side',
    instant: pointing.came + SETTLED,
    pose: sideOn(pointing.room, pointing.feet, doorway),
  },
  {
    what: 'pointing-behind',
    instant: pointing.came + SETTLED,
    pose: behind(pointing.room, pointing.feet, doorway),
  },
  {
    what: 'pointing-a-minute-on',
    instant: pointing.came + SETTLED + POSE_HELD,
    pose: sideOn(pointing.room, pointing.feet, doorway),
  },
  {
    what: 'posing',
    instant: posing.came + SETTLED,
    pose: sideOn(posing.room, posing.feet, SOUTH),
  },
  {
    what: 'posing-a-minute-on',
    instant: posing.came + SETTLED + POSE_HELD,
    pose: sideOn(posing.room, posing.feet, SOUTH),
  },
];

await withCubePage(async ({ shoot, setClock }) =>
  inTurn(SHOTS, async ({ what, instant, pose }) => {
    await setClock(instant * 1000);
    await shoot(path.join(FRAMES, `${what}.png`), pose);
    // A room new to the page waits on the worker's answer to show its mannequin.
    await sleep(ANSWER_MS);
    await shoot(path.join(FRAMES, `${what}.png`), pose);
  }),
);
