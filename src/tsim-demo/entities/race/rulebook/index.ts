export { COLUMNS, PACE, TICK } from './config/settings';
export { play, type WithTaste } from './model/bot';
export { sure } from './model/chance';
export { type Frame, frameOf, YOUR_PLACE } from './model/frame';
export { edgeOf, type Wire } from './model/net';
export { advance, newRace, setMidway, setTraffic } from './model/race';
export type {
  Gate,
  News,
  Race,
  Rider,
  Spike,
  Taught,
  Told,
  Who,
  WithTraffic,
} from './model/race-state';
export {
  hasStumbled,
  heightOf,
  jump,
  sharesStrand,
  waitedShare,
} from './model/riding';
export { choiceAhead, steer, wireAhead } from './model/steering';
export {
  across,
  alongNow,
  down,
  goneFrom,
  layerOf,
  runOf,
  shareOfRun,
  spotOfRider,
  spotOn,
  standing,
  waitsAt,
  wiresFrom,
} from './model/track';
export { busyness, kindAt, ringAt, sendsAt } from './model/traffic';
