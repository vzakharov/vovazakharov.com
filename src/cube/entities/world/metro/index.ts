/**
 * What the metro takes of its floor: the rooms its tunnels, platforms and halls
 * run through, and the doors onto them. Where its lines go is `line`'s.
 */

export type { Crossroads } from '../line';
export { type Watched } from './model/camera';
export {
  CROSSROADS_ACROSS,
  metro,
  METRO_LAYOUT,
  type WithWatched,
} from './model/metro';
export {
  dressesOn,
  dressOf,
  type Ground,
  type Grounded,
  type Grounds,
  METRO_FLOOR,
  ROOM_GROUNDS,
  type StationGrounds,
  TRACK_CLEAR,
  type WithCameras,
  type WithDresses,
  type WithStations,
} from './model/rooms';
export type { WithServices } from './model/services';
export { STAIRS_AT, STEPS_DOWN, STEPS_RUN } from './model/steps';
