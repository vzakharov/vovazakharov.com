/**
 * The songs the dancing one's jukebox has for a night, each by what kind of
 * music it is of, who plays it and when, and the beats they are danced to.
 * Their notes are `score`'s.
 */

export type { Part } from './config/bands';
export { type Drumming, type Groove, GROOVES } from './config/grooves';
export {
  CHORD_COLOURS,
  type ChordColour,
  HARMONIES,
  type Harmony,
} from './config/harmonies';
export { type Beats, beatsOf } from './model/beats';
export {
  type Chorded,
  type Coloured,
  type FromBar,
  type Harmonised,
  metreOf,
  type Paced,
  type Section,
  type Song,
  songsOf,
} from './model/song';
