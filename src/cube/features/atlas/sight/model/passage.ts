import type { Sloped, WithAlong } from '@/scene/shared/lib/plane';

import {
  type Ajar,
  DOORWAY_CLEAR,
  DOORWAY_DEEP,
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
  const {
    hinge,
    edge: [edgeAlong, edgeAcross],
  } = leafLine(door);
  const towards = edgeAlong - hinge - slope * edgeAcross;
  if (towards !== 0) {
    const share = (along - hinge) / towards;
    const across = share * edgeAcross;
    if (share >= 0 && share <= 1 && ahead(across)) {
      return across * secant > 0 ? 'past' : 'short';
    }
  }
  return 'through';
}
