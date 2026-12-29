/**
 * A drawing pinned up in a restroom, by its room's own hour: when it has a fit
 * and which frame of it shows then, painted ahead of time. Ink and paper are
 * `paper`'s, and where on the wall it hangs is `boards`'.
 */

export { drawingsWith, type StagedPin, worldWith } from './lib/staged-pin';
export { firstOf, sheetId, twitchAt, UNSTIRRED } from './lib/twitch';
export {
  framesPainted,
  openSheets,
  type SheetHanging,
  type Sheets,
} from './ui/twitching-sheets';
