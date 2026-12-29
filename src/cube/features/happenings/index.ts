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
export { type Creature, CREATURES } from './creatures';
export {
  type Afoot,
  type Gait,
  IDLING,
  type StoodIn,
  type Swift,
} from './figure';
export {
  type FromRoom,
  lightableIn,
  mannequinFeet,
  mannequinIn,
  mannequinMet,
  mannequinYaw,
  type NearPortals,
  playing,
  POINTS_WITHIN,
  type PortalsNear,
  POSE_HELD,
  type Ringing,
  type RoomSound,
  SHOWER_FLOOR,
  showerIn,
  type Sounded,
  standingOf,
} from './staging';
