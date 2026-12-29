/**
 * The catalogue's rules, with no song read: how a name is spelled and a billing
 * set, how words, hooks and stories are cut into their parts, and what a song's
 * files are called and where they are kept.
 */

export { songPlacements } from './album-tracks.ts';
export { type CreditedName, SONG_AUTHOR } from './author.ts';
export { billedArtists, type SongBilling } from './file-name.ts';
export { hookRuns } from './hook-marks.ts';
export { inlineRuns } from './lyric-inline.ts';
export { entryText, type LyricLine, type WithStanzas } from './lyric-notes.ts';
export {
  type RepoBranch,
  type RepoLocation,
  servedPath,
  type WithBranch,
  type WithRepo,
} from './master-url.ts';
// Types only: the schemas are zod, which a client component entering this
// barrel would carry into every song page's bundle.
export type { MusicAlbum } from './name-brands.ts';
export { MUSIC_ORGANIZATION } from './organization.ts';
export { bill, songRepositoryUrl } from './projects.ts';
export {
  localeProse,
  splitSections,
  type StoryHeadings,
  storyOrder,
} from './sections.ts';
export {
  downloadExtensions,
  extensionOf,
  playedName,
  SONG_BRANCH,
  type SongFile,
  songHome,
  type WithExtension,
} from './song-files.ts';
export {
  type Spelled,
  spelledText,
  type WithSpelledTitle,
} from './spelling.ts';
export {
  type Billing,
  billingText,
  hasLossless,
  type PlayerTrack,
  type SpelledLink,
  trackSource,
  type WithTrack,
  type WithTracks,
} from './track.ts';
export { romanizedTag, type Transliteration } from './transliteration.ts';
