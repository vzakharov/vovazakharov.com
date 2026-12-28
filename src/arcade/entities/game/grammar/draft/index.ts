/**
 * A design half written: what the genes have put in it so far, and what is
 * still missing. It is changed in place; what is open when the genes are done
 * is settled by `finish`.
 */

export {
  add,
  addBody,
  amendBody,
  amendTile,
  blankDraft,
  bodyIn,
  type Change,
  comesBack,
  crowd,
  doneTo,
  type Draft,
  driven,
  FLOATING,
  hasButton,
  hurts,
  isMet,
  isThere,
  layable,
  leads,
  type Need,
  pace,
  plot,
  ROAMING,
  roams,
  roomIn,
  score,
  spare,
  steer,
  steersBy,
  strike,
  tileIn,
  WALL,
  when,
} from './lib/draft';
export { type Extra, type Link, type Write } from './lib/gene';
export {
  isBody,
  isIdle,
  isMobile,
  nothingMore,
  setGoing,
  setHunting,
} from './lib/moving';
export {
  asks,
  changedTile,
  laidTile,
  placeTiles,
  quarryBodies,
  quarryTiles,
  seconds,
  wantsThem,
} from './lib/quarry';
