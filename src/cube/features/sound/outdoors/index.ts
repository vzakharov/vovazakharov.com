/**
 * What there is to hear from any spot on the island, by the second of the hour:
 * a level in each ear for the surf, the sea, the wind and the cube's hum. The
 * sounds themselves are `beds`'.
 */

export { BEACH, heardFrom, SOUNDING_ISLAND } from './model/island';
export {
  INDOORS,
  type Layer,
  type Listener,
  OPEN_AIR,
  type OutsideMix,
  outsideMix,
  perLayer,
  type Scene,
  SOUND_LAYERS,
} from './model/mix';
export { surfAt } from './model/shore';
export { gustAt, SECONDS_AN_HOUR } from './model/weather';
