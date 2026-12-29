/**
 * Which mushroom a picked window or door goes into, whether it has room for
 * one, and where a door is seated so that the mushrooms in front leave it in
 * sight. The house, and how it is drawn, is `mushroom`'s.
 */

export {
  canFurnish,
  furnishedTarget,
  newestWithRoom,
  selectedMushroom,
} from './model/furnishing';
export { doorSeats } from './ui/door-seats';
