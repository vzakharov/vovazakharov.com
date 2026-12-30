/**
 * The songs the dancing one's jukebox has for a night, each by what kind of
 * music it is of, who plays it and when, and the beats they are danced to.
 * Their notes are `score`'s.
 */

export {
  CHORD_COLOURS,
  type ChordColour,
  HARMONIES,
  type Harmony,
} from './config/harmonies';
export { beatsOf, type WithBeats } from './model/beats';
export {
  type Chorded,
  type Coloured,
  type FromBar,
  type Harmonised,
  metreOf,
  type Paced,
  type Section,
  type Song,
  SONG_LASTS,
  songsOf,
  type WithSongs,
} from './model/song';
