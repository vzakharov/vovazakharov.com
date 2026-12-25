import {
  blended,
  cross,
  dot,
  minus,
  plus,
  type ThingAt,
  times,
  unit,
  type Vec3,
} from '@/cube/entities/world';

import { type Axes, inAxes, turnedAbout } from '../../../hand';

/** A thing, and the point a hand has hold of it by. */
type InHold = { thing: ThingAt; by: Vec3 };

/** A thing's own axes, square to each other: its length, its face and its side. */
const axesOf = ({ lengthwise, faceward }: ThingAt): Axes => [
  lengthwise,
  faceward,
  cross(lengthwise, faceward),
];

/** The one turn that takes a thing lying as `a` to lying as `b`: `angle` radians about `axis`. */
function turnBetween(
  a: ThingAt,
  b: ThingAt,
): { axis: Vec3; angle: number } | null {
  const [from, to] = [axesOf(a), axesOf(b)];
  const both = ([0, 1, 2] as const).map((i) => [from[i], to[i]] as const);
  // The turn's matrix: its trace is 1 + 2 cos, its skew part 2 sin along the axis.
  let trace = 0;
  let about: Vec3 = [0, 0, 0];
  for (const [p, q] of both) {
    trace += dot(p, q);
    about = plus(about, cross(p, q));
  }
  const angle = Math.acos(Math.min(1, Math.max(-1, (trace - 1) / 2)));
  if (angle < 1e-6) return null;
  if (Math.hypot(...about) > 1e-6) return { axis: unit(about), angle };
  // Half a turn, which leaves an axis halfway between a way and where it went.
  const [halfway = about] = both
    .map(([p, q]) => plus(p, q))
    .toSorted((p, q) => Math.hypot(...q) - Math.hypot(...p));
  return { axis: unit(halfway), angle };
}

/** A thing `share` of the way from being as `a` to being as `b`, turned as little as takes it there. */
export function thingBetween(a: ThingAt, b: ThingAt, share: number): ThingAt {
  const turn = turnBetween(a, b);
  const turned = (way: Vec3): Vec3 => {
    if (turn === null) return way;
    const { axis, angle } = turn;
    const along = times(axis, dot(way, axis));
    return plus(along, turnedAbout(minus(way, along), axis, angle * share));
  };
  return {
    centred: blended(a.centred, b.centred, share),
    lengthwise: turned(a.lengthwise),
    faceward: turned(a.faceward),
  };
}

/** `a`, whose two ends are alike, its nearer one leading on the way to `b`: it never turns end over end. */
export const leading = (a: ThingAt, b: ThingAt): ThingAt =>
  dot(a.lengthwise, b.lengthwise) < 0
    ? { ...a, lengthwise: times(a.lengthwise, -1) }
    : a;

/**
 * A thing between two places as `thingBetween` has it, and never out of the
 * hand that `b` is held by, whose hold slips along it from the one to the
 * other.
 */
export function carriedBetween(a: InHold, b: InHold, share: number): ThingAt {
  /** Where on the thing the hand has it, by the thing's own axes. */
  const holdOn = ({ thing, by }: InHold): Vec3 => {
    const out = minus(by, thing.centred);
    const [along, faceward, across] = axesOf(thing);
    return [dot(out, along), dot(out, faceward), dot(out, across)];
  };
  const thing = thingBetween(a.thing, b.thing, share);
  const hold = blended(holdOn(a), holdOn(b), share);
  return { ...thing, centred: minus(b.by, inAxes(axesOf(thing), hold)) };
}
