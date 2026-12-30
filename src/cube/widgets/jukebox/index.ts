/**
 * A jukebox with a different song every time: what kinds of music a night has,
 * the beats they are danced to, and playing them in step with the world's
 * clock. Where the music comes from and who dances to it is the page's.
 */

export { createJukebox, type Tuned } from './player';
export {
  beatsOf,
  type Song,
  SONG_LASTS,
  songsOf,
  type WithBeats,
  type WithSongs,
} from './songs';
export { type Stereo, tapeMade, tapeOf } from './tape';
