import { clamp01, lerp } from '@/scene/shared/lib/ease';

import { pathHash } from '@/dice/shared/roll';

import type { Location } from '@/cube/shared/backend-protocol';
import {
  isRoom,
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
  const rooms = new Map([...seen, ...(beyond ?? [])]);
  for (let dx = -EARSHOT; dx <= EARSHOT; dx += 1) {
    for (let dy = -EARSHOT; dy <= EARSHOT; dy += 1) {
      const room = { n, x: x + BigInt(dx), y: y + BigInt(dy) };
      if (isRoom(n, room.x, room.y)) rooms.set(roomKey(room), room);
    }
  }
  return rooms;
}

export type Visitor = Room & Location;

export function footfall(
  ear: Pose,
  source: Visitor,
  strength: number,
  key: string,
): SoundCue | null {
  if (source.n !== ear.n) return null;
  const { scale, x, y, u, v } = source;
  const from = bearingOf(ear, ear.yaw, {
    u: Number(x - ear.x) + u,
    v: Number(y - ear.y) + v,
  });
  if (from.roomsAway >= EARSHOT) return null;
  return {
    kind: 'footfall',
    strength,
    scale,
    seed: word(key),
    from,
    loud: 0.55,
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
  const turn = to.yaw - from.yaw;
  return {
    ...to,
    u: lerp(from.u, to.u, share),
    v: lerp(from.v, to.v, share),
    yaw: from.yaw + share * Math.atan2(Math.sin(turn), Math.cos(turn)),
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
