/**
 * Everything heard in the cube but voices: footsteps, rooms, the island
 * outside, what bodies and machines do, and the mixer it all plays through.
 * Whatever speaks or screams is `voice`'s.
 */

export { type Beds, bedsOf, rendered } from './beds';
export {
  type Bearings,
  bodiesHeard,
  type Dulled,
  type Follower,
  type Following,
  type Gaited,
  type HeardBeing,
  type HeardBodies,
  type HeardShower,
  LAWS,
  type LetGo,
  levelAt,
  type Living,
  placedFrom,
  type Reach,
} from './bodies';
export { bearingOf, samplesOf, type SoundCue, tubeOn, voicedOf } from './cues';
export { isWhole, piecework, whole } from './dsp';
export {
  BEACH,
  gustAt,
  heardFrom,
  INDOORS,
  type Layer,
  type Listener,
  type OutsideMix,
  outsideMix,
  perLayer,
  type Scene,
  SOUND_LAYERS,
  SOUNDING_ISLAND,
  surfAt,
} from './outdoors';
export { type Running, tapLasts, tapRunning, waterMoved } from './repertoire';
export {
  air,
  bufferOf,
  type Clocked,
  createSoundscape,
  type Ears,
  hum,
  impulse,
  type Mouthpieces,
  type Outlet,
  ROOM_LEVELS,
  type Sounding,
  type WithOutlet,
} from './scape';
