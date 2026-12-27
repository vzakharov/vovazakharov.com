/**
 * Where the cube's inside meets the world: the doorway in its east face, the
 * sunbeam that comes in by it, and the quarter turn between the shell, which
 * keeps the world's bearings, and the rooms inside. Both frames have x east, y
 * up, z south. Where the cube stands is `island`'s.
 */

export { beamPatches, crossesBeam, DOOR_INNER } from './beam';
export {
  type Box,
  CUBE_METRES,
  DOORWAY,
  DOORWAY_CUT,
  ROOM_DOORWAY,
  type WallSide,
} from './frame';
export { SHELL_TURN } from './shell-turn.shader.generated';
export {
  INTERIOR_TURN,
  QUARTER_TURNS,
  type Quarters,
  toRoom,
  toShell,
  turnedToRoom,
  turnedToShell,
  yawToRoom,
  yawToShell,
} from './turn';
export { SUN, SUN_DIR, SUN_LIGHT } from '@/nature/shared/air/sun';
