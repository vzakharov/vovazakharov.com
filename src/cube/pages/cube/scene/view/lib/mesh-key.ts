import { type Ajar, type Pose, roomKey } from '@/cube/entities/world';

const doorKey = (door: Ajar, leadsAway: boolean): string =>
  `${roomKey(door)}${String(door.isEast)}${leadsAway ? '>' : ''}`;

/**
 * What a mesh is built for: the room of an eye at `pose`, the door open and
 * whether it leads to another floor, as of a `generation` of the world.
 */
export const meshKeyOf = (
  pose: Pose,
  generation: number,
  door: Ajar | null,
  leadsAway: boolean,
): string =>
  `${roomKey(pose)}#${String(generation)}#${door === null ? '' : doorKey(door, leadsAway)}`;
