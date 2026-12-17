import { clamp01, lerp } from '@/scene/shared/lib/ease';

import { pathHash } from '@/dice/shared/roll';

import {
  FIRST_AUDIBLE_FLOOR,
  FIRST_SHARED_FLOOR,
  type Location,
} from '@/cube/shared/backend-protocol';
import { shortTurn } from '@/cube/shared/lib/turn';
import { themeOf } from '@/cube/entities/theme';
import {
  DEEPEST_FLOOR,
  isRoom,
  parent,
  placed,
  planted,
  type Pose,
  type Room,
  roomKey,
} from '@/cube/entities/world';
import { walker } from '@/cube/features/happenings';
import { EYE_HEIGHT } from '@/cube/features/player';
import { bearingOf, type SoundCue } from '@/cube/features/sound';

export type Rooms = ReadonlyMap<string, Room>;

/** Send changed poses ten times a second and ease between the last two. */
export const MOVE_MS = 100;
const EARSHOT = 3;
const word = pathHash(planted.seed);

/** Include rooms behind walls. Exact distance is measured at each footfall. */
export function nearby({ n, x, y }: Room, seen: Rooms, beyond?: Rooms): Rooms {
  const rooms = new Map<string, Room>();
  if (n < FIRST_SHARED_FLOOR) return rooms;
  // A hole or portal can look back into a solo floor.
  for (const [key, room] of [...seen, ...(beyond ?? [])]) {
    if (room.n >= FIRST_SHARED_FLOOR) rooms.set(key, room);
  }
  around(rooms, { n, x, y }, EARSHOT);
  return rooms;
}

/** All rooms within reach of any point of a square of width `span`. */
function around(
  rooms: Map<string, Room>,
  { n, x, y }: Room,
  reach: number,
  span = 1,
): void {
  for (let dx = -reach; dx < span + reach; dx += 1) {
    for (let dy = -reach; dy < span + reach; dy += 1) {
      const room = { n, x: x + BigInt(dx), y: y + BigInt(dy) };
      if (isRoom(n, room.x, room.y)) rooms.set(roomKey(room), room);
    }
  }
}

/** Additional rooms heard through slabs. One room covers four on the floor below. */
export function throughSlabs(at: Room, watched: Rooms): Rooms {
  const rooms = new Map<string, Room>();
  if (at.n < FIRST_AUDIBLE_FLOOR) return rooms;
  if (at.n > FIRST_AUDIBLE_FLOOR) {
    around(rooms, parent(at), Math.ceil(EARSHOT / 2));
  }
  if (at.n < DEEPEST_FLOOR) {
    around(rooms, { n: at.n + 1, x: 2n * at.x, y: 2n * at.y }, EARSHOT * 2, 2);
  }
  // A room in sight already sends every step with its normal movements.
  for (const key of watched.keys()) rooms.delete(key);
  return rooms;
}

export type Visitor = Room & Location;

export function footfall(
  ear: Pose,
  source: Visitor,
  strength: number,
  key: string,
): SoundCue | null {
  const across = source.n !== ear.n;
  if (
    Math.min(source.n, ear.n) < FIRST_AUDIBLE_FLOOR ||
    Math.abs(source.n - ear.n) > 1 ||
    (!across && ear.n < FIRST_SHARED_FLOOR)
  )
    return null;
  const {
    origin: [east, slab, south],
    roomSide,
  } = placed(ear, source);
  const u = east + source.u * roomSide;
  const v = south + source.v * roomSide;
  const from = bearingOf(ear, ear.yaw, { u, v });
  const height = slab - ear.eyeAbove;
  const distance = across ? Math.hypot(from.roomsAway, height) : from.roomsAway;
  if (distance >= EARSHOT) return null;
  // Web Audio looks along negative Z, with X right and Y up.
  const forward =
    (u - ear.u) * Math.cos(ear.yaw) + (v - ear.v) * Math.sin(ear.yaw);
  const tilt = Math.sin(ear.elevation);
  const level = Math.cos(ear.elevation);
  const { footing } = themeOf(source.n).sound;
  return {
    kind: 'footfall',
    strength,
    footing,
    scale: source.scale * roomSide,
    seed: word(key),
    from: { ...from, roomsAway: distance },
    loud: across ? 0.32 : 0.55,
    spatial: {
      position: [
        from.rightward * from.roomsAway,
        height * level - forward * tilt,
        -forward * level - height * tilt,
      ],
      muffled: across,
    },
  };
}

type Track = {
  from: Visitor;
  to: Visitor;
  receivedAt: number;
  strideSwing: number;
};

function between({ from, to, receivedAt }: Track, now: number): Visitor {
  const share = clamp01((now - receivedAt) / MOVE_MS);
  if (share === 1) return to;
  return {
    ...to,
    u: lerp(from.u, to.u, share),
    v: lerp(from.v, to.v, share),
    yaw: from.yaw + share * shortTurn(to.yaw - from.yaw),
    eyeAbove: lerp(from.eyeAbove, to.eyeAbove, share),
    scale: lerp(from.scale, to.scale, share),
  };
}

/** Sample the same motion as the mannequins, only on the floor being mapped. */
export function* onFloor(tracks: Iterable<Track>, n: number, now: number) {
  for (const track of tracks) {
    if (track.to.n === n) yield between(track, now);
  }
}

/** Rebase a crossing into the destination room. Snap on portals and falls. */
export function moved(
  last: Track | undefined,
  to: Visitor,
  now: number,
): Track {
  const still = { from: to, to, receivedAt: now, strideSwing: 0 };
  if (last?.to.n !== to.n) return still;
  const prior = between(last, now);
  const u = Number(prior.x - to.x) + prior.u;
  const v = Number(prior.y - to.y) + prior.v;
  const distance = Math.hypot(u - to.u, v - to.v) / to.scale;
  if (distance > 0.25) return still;
  return {
    from: { ...prior, u, v },
    to,
    receivedAt: now,
    strideSwing: clamp01(distance / 0.035),
  };
}

export function shown(track: Track, now: number, seconds: number) {
  const pose = between(track, now);
  const { u, v, eyeAbove, scale, yaw } = pose;
  const feet = eyeAbove - EYE_HEIGHT * scale;
  const fade = clamp01(2 - (now - track.receivedAt) / MOVE_MS);
  const swing = Math.sin(seconds * 6) * track.strideSwing * fade;
  return walker(pose, [u, feet, v], yaw, scale, swing, seconds);
}
