/**
 * Pictures of the rooms a player owns, as the security camera over each suite
 * sees them, with no player in any. The list they hang in is `rooms`'; the
 * camera seen in the cube is `decor`'s.
 */

export { type Taken, takeOf } from './lib/room-take';
export { openRoomPictures, type RoomPictures } from './ui/room-pictures';
