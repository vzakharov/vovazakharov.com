import type { Vec3 } from '@/cube/entities/world';

import type { Mark } from '../../figure';
import type { About } from '../../numbers';

/** Where in a room a number is danced: the point it was made about, the point of the room that comes to, and whether what was to the right of that is to the left. */
export type Frame = About & { to: Mark; isMirrored: boolean };

/** `at` of a number's own coordinates as a mark of the room. */
export function markIn({ about, to, isMirrored }: Frame, at: Mark): Mark {
  const [east, south] = [at.u - about.u, at.v - about.v];
  const [cos, sin] = [Math.cos(about.yaw), Math.sin(about.yaw)];
  const way = isMirrored ? -1 : 1;
  const [ahead, right] = [
    east * cos + south * sin,
    way * (south * cos - east * sin),
  ];
  const [over, down] = [Math.cos(to.yaw), Math.sin(to.yaw)];
  return {
    u: to.u + ahead * over - right * down,
    v: to.v + ahead * down + right * over,
    yaw: to.yaw + way * (at.yaw - about.yaw),
  };
}

/** `point` of a number's own coordinates in the room. */
export function pointIn(frame: Frame, [east, up, south]: Vec3): Vec3 {
  const { u, v } = markIn(frame, { u: east, v: south, yaw: 0 });
  return [u, up, v];
}
