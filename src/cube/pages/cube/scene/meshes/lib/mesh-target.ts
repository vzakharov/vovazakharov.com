import type { WithKey } from '@/kernel/shared/typings';

import {
  type Ajar,
  type Pose,
  type Posed,
  roomKey,
  type Stride,
} from '@/cube/entities/world';

import { poseIn } from '../../../lens';

/** The world an eye looks at, and how. */
type Looking = Posed & {
  /** How many times the world has changed. */
  generation: number;
  /** The door the eye sees open, and whether that leads to another floor. */
  ajar: Ajar | null;
  leadsAway: boolean;
  /** The stride of a line that the eye rides through. */
  stride: Stride | null;
};

/** What a mesh is built for, and in whose frame: `key` is another where it is to be another mesh. */
export type Target = Looking & WithKey;

const doorKey = (door: Ajar, leadsAway: boolean): string =>
  `${roomKey(door)}${String(door.isEast)}${leadsAway ? '>' : ''}`;

/**
 * What a mesh is to be built for: the room of the eye, or, for one that rides,
 * the whole of its stride. A door seen open is seen from one room alone.
 */
export function targetOf(looking: Looking): Target {
  const { pose, generation, ajar, leadsAway } = looking;
  const stride = ajar === null ? looking.stride : null;
  const from: Pose = stride === null ? pose : poseIn(stride.begins);
  const place = stride === null ? roomKey(pose) : stride.key;
  const through = ajar === null ? '' : doorKey(ajar, leadsAway);
  return {
    ...looking,
    stride,
    pose: from,
    key: `${place}#${String(generation)}#${through}`,
  };
}
