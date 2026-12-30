import { pick } from '@/kernel/shared/lib/collections';

import { CEILING_HEIGHT } from '@/cube/shared/lib/room-shape';
import { shortTurn } from '@/cube/shared/lib/turn';
import type { InRoom } from '@/cube/entities/world';

import {
  type Crossed,
  type Standing,
  straightened,
  walkable,
} from '../../../roam';
import type { Bared } from './bared';
import { beside, crossing } from './crossing';
import {
  type Face,
  heightOver,
  isWall,
  type OnFace,
  placeUnder,
  PLANES,
  pointOn,
} from './faces';
import {
  carriedOn,
  faceUnder,
  type Perch,
  type Strip,
  unrolled,
} from './strip';

/** Where it goes over a room's side without slowing: `on` the line, straight on from `inside`, both as the face has them. */
export type Sill = OnFace & Crossed;

export type End = Perch | Sill;

/** A way over a room's faces as it is gone, crown first, told on the strip those make. */
export type Track = {
  strip: Strip;
  /** How long it is to the feet, in room sides, the turns at its ends with it. */
  footage: number;
  /** How it stands so far along it; past a sill it goes straight on. */
  at: (gone: number) => Standing;
};

/** How much room it wants to either side, in room sides. */
const GIRTH = 0.075;

/** How long a turn on the spot is to the feet, in room sides a radian. */
const TURNING = 0.045;

/** How far past a sill its way is told, in room sides. */
const PAST_SILL = 0.2;

export const isSill = (end: End): end is Sill => 'on' in end;

/** How much room there is about a place of a strip: off what stands there, and off every edge the strip does not go over. */
function clearOn(bared: Bared, faces: readonly Face[], strip: Strip) {
  return (at: InRoom): number => {
    const nth = faceUnder(strip, at);
    const [face, plane] = [faces[nth], strip[nth]];
    if (face === undefined || plane === undefined) return 0;
    const point = pointOn(plane, at);
    const own = placeUnder(PLANES[face], point);
    const down = isWall(face) ? CEILING_HEIGHT : 1;
    if (own.u < 0 || own.u > 1 || own.v < 0 || own.v > down) return 0;
    const crossed = new Set([faces[nth - 1], faces[nth + 1]]);
    return Math.min(
      bared.on(face)?.clearAt(own) ?? 0,
      ...beside(face, bared)
        .filter((next) => !crossed.has(next))
        .map((next) => heightOver(PLANES[next], point)),
    );
  };
}

/** `far` on from `b`, straight on from `a`. */
function onFrom(a: InRoom, b: InRoom, far: number): InRoom {
  const long = Math.hypot(b.u - a.u, b.v - a.v);
  return {
    u: b.u + ((b.u - a.u) * far) / long,
    v: b.v + ((b.v - a.v) * far) / long,
  };
}

/** The least it goes straight on from a sill before it turns, in room sides. */
const STRAIGHT_IN = 0.12;

/** `path` from a place straight on from `on`, that being no farther in than where it goes next. */
function turningIn(on: InRoom, path: readonly InRoom[]): InRoom[] {
  const [inside, next, ...others] = path;
  if (inside === undefined || next === undefined) return [...path];
  const [east, south] = [inside.u - on.u, inside.v - on.v];
  const deep = Math.hypot(east, south);
  const goes = ((next.u - on.u) * east + (next.v - on.v) * south) / deep;
  const share = Math.min(1, Math.max(STRAIGHT_IN, goes) / deep);
  const turnsAt = { u: on.u + east * share, v: on.v + south * share };
  const isThere = Math.hypot(next.u - turnsAt.u, next.v - turnsAt.v) < 1e-3;
  return isThere ? [next, ...others] : [turnsAt, next, ...others];
}

/** The way between two ends in a room for one so wide. */
export function trackOver(bared: Bared, from: End, to: End): Track {
  const placeIn = (end: End) => ({
    ...pick(end, 'face'),
    at: isSill(end) ? end.inside : end.stands,
  });
  const walked = crossing(bared, placeIn(from), placeIn(to), GIRTH);
  const faces: [Face, ...Face[]] = [from.face];
  const walkedOn = walked.map(({ face, at }) => {
    if (faces.at(-1) !== face) faces.push(face);
    return { nth: faces.length - 1, point: pointOn(PLANES[face], at) };
  });
  const strip = unrolled(faces);
  const flat = walkedOn.map(({ nth, point }) =>
    placeUnder(strip[nth] ?? strip[0], point),
  );
  const clearAt = clearOn(bared, faces, strip);
  let cut = straightened({ clearAt }, flat, GIRTH);
  const carried = (face: Face, at: InRoom) =>
    carriedOn(strip, { face, stands: { ...at, yaw: 0 } });
  if (isSill(from)) cut = turningIn(from.on, cut);
  if (isSill(to)) {
    const out = turningIn(carried(to.face, to.on), cut.toReversed());
    cut = out.toReversed();
  }
  const before = isSill(from)
    ? [onFrom(from.inside, from.on, PAST_SILL), from.on]
    : [];
  const after = isSill(to)
    ? [to.on, onFrom(to.inside, to.on, PAST_SILL)].map((at) =>
        carried(to.face, at),
      )
    : [];
  const path = walkable([...before, ...cut, ...after]);
  const crownFirst = (gone: number): Standing => {
    const { yaw, ...at } = path.at(gone);
    return { ...at, yaw: yaw + Math.PI / 2 };
  };
  const skipped = isSill(from) ? PAST_SILL : 0;
  const measures = path.measures - skipped - (isSill(to) ? PAST_SILL : 0);
  const [first, last] = [crownFirst(skipped), crownFirst(skipped + measures)];
  const turnFrom = isSill(from) ? 0 : shortTurn(from.stands.yaw - first.yaw);
  const turnTo = isSill(to)
    ? 0
    : shortTurn(carriedOn(strip, to).yaw - last.yaw);
  const setsOff = TURNING * Math.abs(turnFrom);
  const comesTo = TURNING * Math.abs(turnTo);
  const footage = setsOff + measures + comesTo;
  return {
    strip,
    footage,
    at: (gone) => {
      if (gone < setsOff) {
        const share = 1 - Math.max(0, gone) / setsOff;
        return { ...first, yaw: first.yaw + turnFrom * share };
      }
      const past = gone - setsOff - measures;
      if (past > 0 && comesTo > 0) {
        const share = Math.min(1, past / comesTo);
        return { ...last, yaw: last.yaw + turnTo * share };
      }
      return crownFirst(gone - setsOff + skipped);
    },
  };
}
