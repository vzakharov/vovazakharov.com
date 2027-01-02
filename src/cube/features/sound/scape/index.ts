/**
 * The cube's sound as the page plays it: the mixer every sound goes through,
 * and each room's own hum, air and echo.
 */

export { air, hum, impulse, ROOM_LEVELS } from './model/tone';
export { bufferOf } from './ui/buffer';
export type {
  Clocked,
  Ears,
  Mouthpieces,
  Outlet,
  Sounding,
  WithOutlet,
} from './ui/follower';
export { createSoundscape } from './ui/soundscape';
