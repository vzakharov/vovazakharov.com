/**
 * The song as the picture follows it: its sections, pulse, kicks and words, and
 * how wide the singer's jaw hangs on a note. Times are seconds into the song,
 * negative through the film's opening; `filmTime` turns one into the film's
 * own.
 */

export { CHANT, VERSE_CALLS } from './calls';
export { ENERGY_RATE } from './energy';
export { punch } from './hits';
export { jaw } from './jaw';
export { KICKS } from './kick-data';
export { LYRIC_LINES } from './lines';
export { pulse } from './pulse';
export {
  beatSeconds,
  type Section,
  sectionAt,
  sectionNamed,
  SECTIONS,
} from './sections';
export { FILM_END, filmTime, PREROLL, SONG_SECONDS } from './song';
export { through, within } from './span';
export type { Word } from './words';
