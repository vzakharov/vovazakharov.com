import {
  cross,
  dot,
  type InRoom,
  minus,
  plus,
  times,
  type Vec3,
} from '@/cube/entities/world';

import type { Standing } from '../../../roam';
import type { Frame } from '../../figure';
import {
  type Face,
  heightOver,
  type OnFace,
  placeUnder,
  type Plane,
  PLANES,
  pointOn,
} from './faces';

/**
 * Faces of a room, each meeting the next at an edge, laid down flat in the
 * plane of the first: a way over all of them is a line on that, and a place is
 * told in it as one on a floor is. Each is told as it is folded up from there.
 */
export type Strip = readonly [Plane, ...Plane[]];

/** `next` as it goes on from `last`, folded up along the edge they meet at. */
function foldedOn(last: Plane, next: Plane): Plane {
  const { out } = next;
  const folded = (way: Vec3): Vec3 => {
    const [ahead, off] = [-dot(way, out), dot(way, last.out)];
    return plus(
      plus(way, times(plus(out, last.out), ahead)),
      times(minus(out, last.out), off),
    );
  };
  const edge = minus(next.from, times(last.out, heightOver(last, next.from)));
  return {
    from: plus(edge, folded(minus(last.from, edge))),
    over: folded(last.over),
    down: folded(last.down),
    out,
  };
}

/** The strip that faces make, one after another. */
export function unrolled([first, ...others]: readonly [
  Face,
  ...Face[],
]): Strip {
  const strip: [Plane, ...Plane[]] = [PLANES[first]];
  for (const face of others) {
    strip.push(foldedOn(strip.at(-1) ?? strip[0], PLANES[face]));
  }
  return strip;
}

/** Which of a strip's faces a place on it is on. */
export function faceUnder(strip: Strip, at: InRoom): number {
  const past = strip.findIndex((face, nth) => {
    const next = strip[nth + 1];
    return next === undefined || heightOver(next, pointOn(face, at)) >= 0;
  });
  return Math.max(0, past);
}

/** The point of the room a place on a strip is. */
export const pointOf = (strip: Strip, at: InRoom): Vec3 =>
  pointOn(strip[faceUnder(strip, at)] ?? strip[0], at);

/** How far off an edge one begins to lean into the face beyond, and how far past it has straightened out of it: as far as its crown goes before it. */
const BEND = 0.12;

/** `way` turned by `angle` from `out` towards `other`, square to it. */
function leaning(way: Vec3, out: Vec3, other: Vec3, angle: number): Vec3 {
  const [aside, up] = [dot(way, other), dot(way, out)];
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  return plus(
    plus(way, times(other, aside * (cos - 1) + up * sin)),
    times(out, up * (cos - 1) - aside * sin),
  );
}

const towards = ({ over, down }: Plane, yaw: number): Vec3 =>
  plus(times(over, Math.cos(yaw)), times(down, Math.sin(yaw)));

/** How one stands at a place of a strip: straight out of the face there, and by an edge leaning from the one to the other. */
export function standingAt(strip: Strip, { u, v, yaw }: Standing): Frame {
  const nth = faceUnder(strip, { u, v });
  const face = strip[nth] ?? strip[0];
  const { out } = face;
  const at = pointOn(face, { u, v });
  const front = towards(face, yaw);
  const right = cross(out, front);
  const beside = [strip[nth - 1], strip[nth + 1]].find(
    (other) => other !== undefined && heightOver(other, at) < BEND,
  );
  if (beside === undefined) {
    return { at, rightwards: right, upwards: out, facewards: front };
  }
  const off = heightOver(beside, at);
  const angle = ((BEND - off) / (2 * BEND)) * (Math.PI / 2);
  const leant = (way: Vec3) => leaning(way, out, beside.out, angle);
  // Its feet follow a quarter of a circle that touches both faces.
  return {
    at: plus(
      plus(at, times(beside.out, BEND * (1 - Math.sin(angle)) - off)),
      times(out, BEND * (1 - Math.cos(angle))),
    ),
    rightwards: leant(right),
    upwards: leant(out),
    facewards: leant(front),
  };
}

/** Somewhere on a face, as that itself has it, and which way it looks there. */
export type Perch = OnFace & { stands: Standing };

/** A place on the last of a strip's faces, as the strip has it. */
export function carriedOn(strip: Strip, { face, stands }: Perch): Standing {
  const [plane, last] = [PLANES[face], strip.at(-1) ?? strip[0]];
  const front = towards(plane, stands.yaw);
  return {
    ...placeUnder(last, pointOn(plane, stands)),
    yaw: Math.atan2(dot(front, last.down), dot(front, last.over)),
  };
}
