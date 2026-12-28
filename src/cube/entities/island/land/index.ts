/**
 * Where things are on the island: the cube and its doorway, the ladder up to
 * it, the spot where the player wakes. In the world frame, in metres. The
 * ground under them is `height`'s.
 */

export {
  DOOR_LADDER,
  LADDER_ACROSS,
  LADDER_OUT,
  LADDER_UP,
  LADDER_WGSL,
  type Laddered,
} from './model/ladder';
export {
  CUBE_AT,
  CUBE_BOX,
  DOORWAY_BOX,
  toCube,
  toWorld,
  WAKE_AT,
  WORLD,
} from './model/place';
