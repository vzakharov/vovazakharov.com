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
<<<<<<< HEAD
  asDrawing,
  type Climbing,
  type Creature,
  CREATURES,
  homeOf,
  madeOf,
  type NightOut,
  type Outing,
  outingOf,
  type Stay,
  stayAt,
  staysOf,
  type StrollAsked,
  strollIn,
  strollOf,
  type Visit,
} from './creatures';
export {
=======
>>>>>>> origin/creatures
  type Afoot,
  type Gait,
  IDLING,
  type StoodIn,
  type Swift,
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
  type FromRoom,
  type Happening,
  lightableIn,
  mannequinFeet,
  mannequinIn,
  mannequinMet,
  mannequinYaw,
  type NearPortals,
  NOTHING,
  playing,
  POINTS_WITHIN,
  type PortalsNear,
  POSE_HELD,
  type Ringing,
  type RoomSound,
  SHOWER_FLOOR,
  showerIn,
  shown,
  type Sounded,
  standingOf,
} from './staging';
