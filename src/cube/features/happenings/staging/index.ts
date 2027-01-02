/**
 * Which act plays in a room and when, by chances everyone shares, and the form
 * each act takes. The mannequins and showers themselves are here too, since a
 * match or a burning body has to find them; the other acts are `act`'s.
 */

export { pick } from './lib/pick';
export {
  figure,
  mannequin,
  mannequinFeet,
  mannequinLocation,
  type OnStand,
  onStand,
  POINTS_WITHIN,
  POSE_HELD,
  standPlate,
} from './model/figures';
export {
  type HappeningKind,
  type Pace,
  PACES,
  SHOWER_FLOOR,
} from './model/kinds';
export { mannequinMet, standingOf } from './model/meet';
export { lightableIn, mannequinIn, playing } from './model/schedule';
export { shower, showerIn } from './model/shower';
export {
  type Act,
  type Chanced,
  type Flooding,
  type FromRoom,
  type Happening,
  heard,
  type Lasting,
  type NearPortals,
  NOTHING,
  type PortalsNear,
  type Resounding,
  type Ringing,
  type RoomSound,
  type Run,
  shown,
  type SoundedFor,
  sounding,
  type Staging,
  type Waterlined,
} from './model/staging';
