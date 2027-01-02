/**
 * What stirs in the rooms besides the one looking: acts that come and go by
 * themselves, mannequins, showers, and other players' bodies. What only stands
 * there is `decor`; the viewer's own body is `player`.
 */

export { happening, phoneIn, sheetIn } from './act';
export {
  type Badge,
  BADGE_SHAPE,
  badgeOf,
  type Firelight,
  firelightOf,
  type Individual,
  type Someone,
  someoneAt,
  type WithBeing,
} from './being';
export {
  type Afoot,
  DUMMY,
  figureAt,
  type Gait,
  GROWN,
  IDLING,
  type StoodIn,
  type Swift,
  type UpperBody,
} from './figure';
export {
  about,
  bar,
  block,
  heading,
  type Made,
  panel,
  type Turn,
  turned,
} from './solid';
export {
  type Flooding,
  type FromRoom,
  type Happening,
  type Lasting,
  lightableIn,
  mannequinFeet,
  mannequinIn,
  mannequinLocation,
  mannequinMet,
  type NearPortals,
  NOTHING,
  playing,
  POINTS_WITHIN,
  type PortalsNear,
  POSE_HELD,
  type Resounding,
  type Ringing,
  type RoomSound,
  SHOWER_FLOOR,
  showerIn,
  shown,
  type SoundedFor,
  standingOf,
  type Waterlined,
} from './staging';
