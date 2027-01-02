/**
 * Where a walk begins and goes on from: its URL, a creature sought, the place
 * its player left, a death, a trip to a room of theirs; and what a script may
 * have the page do. The menu shown first is `page/start`; the walk `play`'s.
 */

export { claimInFragment, cubonLink, isClaimable } from './lib/cubon-link';
export type { Follow } from './lib/fragment';
export { inStall } from './lib/in-stall';
export {
  type AtHand,
  type CubePlayHook,
  type InsideSet,
  type OutsideSet,
  PLAY_HOOK,
  PLAY_INSTANT,
  PLAY_QUERY,
  type ScenePlay,
  type SheetInHands,
} from './lib/play';
export { arrivingIn, backIn, backWhere, risenFrom } from './lib/rising';
export {
  backToMenu,
  followPlanted,
  isScripted,
  pushCheat,
  type Start,
  startsItself,
  type WithHome,
  writeAwake,
  writeCheat,
  writeNowhere,
  writeRiding,
} from './lib/start';
export { type Forgetting, storedIn, type Storing } from './lib/storing';
export { isWokenLink, openWoken, WOKEN } from './lib/woken-link';
export { outOfPlace } from './ui/out-of-place';
export { lastPlaces, useHasLeft } from './ui/use-last-place';
export { useTrip } from './ui/use-trip';
export { useUrl } from './ui/use-url';
export { type Gone, startOfVisit, useVisit } from './ui/use-visit';
