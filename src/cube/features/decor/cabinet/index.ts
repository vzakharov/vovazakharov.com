/**
 * An arcade machine's cabinet: what it is built of, and how a hall of them
 * comes on, from the eye out. Which machine stands in it, and where, is
 * `room`'s; the game on its glass is the arcade's.
 */

export { CABINETS } from './config/cabinets';
export {
  COMING_ON_NUMBERS,
  COMING_ON_SPEED,
  EVERYWHERE,
  onAt,
} from './lib/coming-on';
