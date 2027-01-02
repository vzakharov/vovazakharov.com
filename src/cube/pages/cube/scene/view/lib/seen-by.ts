import type { Placed } from '@/scene/shared/lib/plane';

import type { Seen } from '@/gpu/shared/view';

import { toCube } from '@/cube/entities/island';
import {
  eyeInFrame,
  type Jolted,
  type Outside,
  type Pose,
  type Room,
  type Tipped,
} from '@/cube/entities/world';

import { gazeInCube, OUTSIDE_FAR, viewProjection } from '../../../lens';

/** An eye to draw a frame for, `at` the room its frame is built in where it is out of doors. */
type Eye = Placed<Pose> & {
  /** Where it is out of doors; null indoors. */
  outside: Outside | null;
  /** What its body does to an eye indoors, which is level and where `at` has it otherwise. */
  held: Partial<Tipped & Jolted>;
};

/** What `eye` sees in the frame of the room `frame`, through a canvas `aspect` wide per unit of height, `showsOutside` as far as the island goes. */
export function seenBy(
  { at, outside, held }: Eye,
  frame: Room,
  aspect: number,
  showsOutside: boolean,
): Seen {
  const far = showsOutside ? OUTSIDE_FAR : undefined;
  if (outside !== null) {
    const eye = toCube(outside.eye);
    const { roll } = outside;
    return {
      viewProjection: viewProjection(
        gazeInCube(outside),
        eye,
        aspect,
        at.scale,
        { roll, far },
      ),
      eye,
    };
  }
  const { eye: stood, side } = eyeInFrame(frame, at);
  const { roll, jolt: [east, up, south] = [0, 0, 0] } = held;
  const [x, y, z] = stood;
  const eye = [x + east * side, y + up * side, z + south * side] as const;
  return {
    viewProjection: viewProjection(at, eye, aspect, side * at.scale, {
      roll,
      far,
    }),
    eye,
  };
}
