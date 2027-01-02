/**
 * The way from any room of a floor to any other, wall by wall, however far
 * apart they are. The openings it goes through are `wall`'s; who walks it, and
 * how fast, is told by whoever asks.
 */

export { type Passing, roomBefore } from './model/passing';
export { firstOf, likelyRooms, roomsTo, route } from './model/route';
