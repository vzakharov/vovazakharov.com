export { COLUMNS, PACE } from './config/settings';
export { play } from './model/bot';
export { sure } from './model/chance';
export { type Frame, frameOf, YOUR_PLACE } from './model/frame';
export type { Wire } from './model/net';
export { advance, newRace, setMidway, setTraffic } from './model/race';
export type {
  Gate,
  News,
  Race,
  Rider,
  Spike,
  Told,
  Who,
  WithTraffic,
} from './model/race-state';
export { heightOf, jump, turnBack } from './model/riding';
export { choiceAhead, steer, wireAhead } from './model/steering';
export {
  across,
  alongNow,
  down,
  layerOf,
  runOf,
  spotOfRider,
  spotOn,
  standing,
  wiresFrom,
} from './model/track';
export { busyness, kindAt, ringAt } from './model/traffic';
