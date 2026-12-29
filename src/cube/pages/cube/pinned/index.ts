/**
 * A drawing pinned up in a restroom, by its room's own hour: when it has a fit,
 * which frame of it shows, and when it cries out. Ink and paper are `paper`'s,
 * where it hangs is `boards`', and what a cry sounds like is `voice`'s.
 */

export { cryingNear } from './lib/crying-near';
export { drawingsWith, type StagedPin, worldWith } from './lib/staged-pin';
export { firstOf, sheetId, twitchAt, UNSTIRRED } from './lib/twitch';
export { criesHeard } from './ui/cries';
export {
  framesPainted,
  openSheets,
  type SheetHanging,
  type Sheets,
} from './ui/twitching-sheets';
