import { clamp } from '@/scene/shared/lib/ease';

import { DOORWAY_CUT } from '@/cube/shared/cube-boundary';
import { BODY_RADIUS, EYE_HEIGHT, HALF_LOOK } from '@/cube/shared/lib/body';
import type { InRoom, Setting, Standing } from '@/cube/entities/world';
import type { Stay } from '@/cube/features/creatures';
import { type Floor, groundIn, reaching } from '@/cube/features/decor';

/** How many places along each side of a room are thought of. */
const ALONG = 20;
const PLACES = Array.from(
  { length: ALONG ** 2 },
  (_, nth): InRoom => ({
    u: ((nth % ALONG) + 0.5) / ALONG,
    v: (Math.floor(nth / ALONG) + 0.5) / ALONG,
  }),
);

/** How much more room than a body takes there is to be about it, and how far off a way in or out one is to stand, in room sides. */
const SPARE = 0.02;
const OFF_WAYS = 0.3;

/** How far apart a look is tried for something in its way, in room sides. */
const LOOKS_EVERY = 0.03;

const apart = (a: InRoom, b: InRoom): number =>
  Math.hypot(a.u - b.u, a.v - b.v);

/** The middle of the way through one of a room's walls, on the wall's line. */
function wayThrough(
  { isEast, toward, hasLeaf }: NonNullable<Stay['enters']>,
  isInto: boolean,
): InRoom {
  const along = hasLeaf ? DOORWAY_CUT.middle : 0.5;
  const line = isInto === (toward === 1) ? 0 : 1;
  return isEast ? { u: line, v: along } : { u: along, v: line };
}

/** Whether nothing that stands on `floor` is between two places. */
function isInSight({ clearAt }: Floor, from: InRoom, to: InRoom): boolean {
  const looks = Math.ceil(apart(from, to) / LOOKS_EVERY);
  for (let nth = 1; nth < looks; nth += 1) {
    const [u, v] = [
      from.u + ((to.u - from.u) * nth) / looks,
      from.v + ((to.v - from.v) * nth) / looks,
    ];
    if (clearAt({ u, v }) <= 0) return false;
  }
  return true;
}

/** Looking across the middle of the room from a place. */
const acrossFrom = ({ u, v }: InRoom): number => Math.atan2(0.5 - v, 0.5 - u);

/**
 * Where to stand in a room to see the most of it at one look, out of the way of
 * whoever comes into it and goes on as `stay` says.
 */
export function standAside(
  setting: Setting,
  { enters, leaves }: Stay,
): Standing {
  const floor = groundIn(setting, { tall: EYE_HEIGHT });
  const ways = [
    ...(enters === null ? [] : [wayThrough(enters, true)]),
    ...(leaves === null ? [] : [wayThrough(leaves, false)]),
  ];
  const free = PLACES.filter((at) => floor.clearAt(at) > BODY_RADIUS + SPARE);
  const [comesBy = { u: 0.5, v: 0.5 }] = ways;
  const doorstep = {
    u: clamp(comesBy.u, 0.15, 0.85),
    v: clamp(comesBy.v, 0.15, 0.85),
  };
  const gets = reaching(floor, doorstep, { elbows: BODY_RADIUS });
  const seenFrom = (at: InRoom): number => {
    const yaw = acrossFrom(at);
    return free.filter((other) => {
      const off = Math.atan2(other.v - at.v, other.u - at.u) - yaw;
      return Math.cos(off) > Math.cos(HALF_LOOK) && isInSight(floor, at, other);
    }).length;
  };
  const best = free
    .filter((at) => gets(at) && ways.every((way) => apart(way, at) > OFF_WAYS))
    .map((at) => ({ at, seen: seenFrom(at) }))
    .toSorted((a, b) => b.seen - a.seen)[0];
  const { at } = best ?? { at: doorstep };
  return { ...setting.room, ...at, yaw: acrossFrom(at), elevation: 0 };
}
