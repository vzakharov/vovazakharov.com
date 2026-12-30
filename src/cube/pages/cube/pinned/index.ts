/**
 * A drawing pinned up in a restroom, by its room's own hour: when it cries out,
 * and how its lines, its paper and the lamps go with that. Ink is `paper`'s,
 * where it hangs is `boards`', and what a cry sounds like is `voice`'s.
 */

export { bulgeAt } from './lib/bulge';
export { cryAt, STIRS_BEFORE } from './lib/cry';
export { cryingNear } from './lib/crying-near';
export { lampsLeft } from './lib/lamps';
export { leavingAt, leftId, stillOn } from './lib/leaving';
export { drawingsMade } from './lib/made-drawings';
export { raised } from './lib/raised';
export { drawingsWith, type StagedPin, worldWith } from './lib/staged-pin';
export { firstOf, sheetId, twitchAt, UNSTIRRED } from './lib/twitch';
export { criesHeard } from './ui/cries';
export {
  openSheets,
  type SheetHanging,
  type Sheets,
  sheetsPainted,
  type SheetUp,
} from './ui/twitching-sheets';
