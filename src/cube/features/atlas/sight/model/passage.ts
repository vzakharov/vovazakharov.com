import type { Sloped, WithAlong } from '@/scene/shared/lib/plane';

import {
  type Ajar,
  DOORWAY_CLEAR,
  DOORWAY_DEEP,
  type GroundPose,
  leafLine,
} from '@/cube/entities/world';

/**
 * Where a line of sight crosses a wall's line, in the wall's frame: `along`
 * it from its north or west end, `slope` along per unit across, `run` the
 * line's length to the crossing, and `secant` its length per unit across,
 * signed as it goes east or south.
 */
export type Crossing = WithAlong &
  Sloped & {
    run: number;
    secant: number;
  };

/** Parameter where a ray in the wall's frame meets the finite door leaf. */
function leafHit(
  door: Ajar,
  along: number,
  across: number,
  dAlong: number,
  dAcross: number,
): number | null {
  const {
    hinge,
    edge: [end, depth],
  } = leafLine(door);
  const width = end - hinge;
  const det = dAlong * depth - dAcross * width;
  if (det === 0) return null;
  const share = ((hinge - along) * dAcross + across * dAlong) / det;
  if (share < 0 || share > 1) return null;
  return ((hinge - along) * depth + across * width) / det;
}

/** The leaf can stand between two players whose sight line never crosses its wall. */
export function behindLeaf(
  door: Ajar,
  eye: GroundPose,
  dx: number,
  dy: number,
): boolean {
  const east = Number(eye.x - door.x) + eye.u;
  const south = Number(eye.y - door.y) + eye.v;
  const hit = door.isEast
    ? leafHit(door, south, east - 1, dy, dx)
    : leafHit(door, east, south - 1, dx, dy);
  return hit !== null && hit > 0 && hit <= 1;
}

/**
 * How a line of sight fares at the doorway of `door`, held open: `through` it
 * between the jambs and past the leaf, stopped `short` by the frame, the leaf
 * on the near side or the wall, or stopped by the leaf `past` the wall's line,
 * having seen into the room beyond. The frame is as deep as it stands proud of
 * both faces, so a line slanting across the doorway meets a jamb; the leaf is
 * a line from its hinge, as thin as the map draws a wall.
 */
export function passage(
  door: Ajar,
  { along, slope, run, secant }: Crossing,
  limit = Infinity,
): 'through' | 'short' | 'past' {
  const ahead = (across: number) => {
    const distance = run + across * secant;
    return distance > 0 && distance <= limit;
  };
  const { from, to } = DOORWAY_CLEAR;
  for (const across of [-DOORWAY_DEEP, 0, DOORWAY_DEEP]) {
    const at = along + slope * across;
    if (ahead(across) && (at < from || at > to)) return 'short';
  }
  const hit = leafHit(door, along, 0, slope, 1);
  if (hit !== null && ahead(hit)) return hit * secant > 0 ? 'past' : 'short';
  return 'through';
}
