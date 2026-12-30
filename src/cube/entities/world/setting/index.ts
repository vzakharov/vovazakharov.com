/**
 * A room as whatever stands in it finds it: where it is before an eye, which
 * halves of its walls stand and which slant, its hole, its dice. What does
 * stand in it is `decor`'s; the walls as drawn, `walling`'s.
 */

export {
  descend,
  DROP,
  type Eastward,
  eyeInFrame,
  type Footprint,
  footprint,
  offTo,
  type Placed,
  placed,
  slabHeight,
} from './model/frame';
export {
  goneHalves,
  inPlace,
  type InSetting,
  type MaybeRestroom,
  type Setting,
  settingOf,
  type Settings,
  squareWalls,
  type WallsIn,
  wallsIn,
} from './model/setting';
export { type RolledTraits, traits } from './model/traits';
