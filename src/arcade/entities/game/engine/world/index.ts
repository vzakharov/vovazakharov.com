/**
 * A round at one moment, every number of it in one buffer, so that copying the
 * bytes copies the round: the board, the bodies on it, the way down, the luck.
 * Places are in cells, x to the right and y down, and velocities in cells a
 * tick. What things do to each other is `law`'s.
 */

export {
  cellAt,
  cellBeside,
  columnOf,
  gapAcross,
  gapAlong,
  isOpen,
  isShut,
  isSolid,
  lay,
  OFF,
  rowOf,
  settled,
} from './model/board';
export {
  apart,
  bring,
  cellOf,
  chance,
  isVying,
  letGo,
  nearest,
  NOBODY,
  paceOf,
  pick,
  placeOf,
  remove,
  removeAll,
  send,
  towards,
} from './model/bodies';
export {
  type Game,
  gameOf,
  type Happening,
  HAPPENINGS,
  type Tell,
  TELL_NOBODY,
  type WithGame,
} from './model/game';
export { isPressed, PAD, stickOf, STICKS } from './model/input';
export { firstTurn, heightIn, levelsOf } from './model/levels';
export { alongRoad, type OnRoad, roadCells, startOfRoad } from './model/loop';
export { isGroundOf, splitOf, standIn } from './model/sides';
export {
  heightOf,
  keptDown,
  lowerOf,
  pullAt,
  type Step,
  stepOf,
  turnSlope,
} from './model/slope';
export { nearestTile, NO_WAY, onward, stepsTo } from './model/ways';
export {
  AT,
  blankWorld,
  copyWorld,
  countOf,
  FUSE,
  GOT,
  GROUNDED,
  HEADING,
  HOST,
  HUE,
  HUSH,
  isPlayerIn,
  kindOf,
  LEFT,
  mark,
  METER,
  MOST_CELLS,
  MOST_KINDS,
  MX,
  MY,
  PLAYER,
  real,
  setMark,
  setReal,
  STATUS,
  STUN,
  tileAt,
  TRACE,
  TRACE_STEPS,
  VX,
  VY,
  WAY,
  whole,
  type World,
  X,
  Y,
} from './model/world';
