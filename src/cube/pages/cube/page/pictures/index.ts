/**
 * Pictures of the rooms a player owns, as the security camera over each suite
 * sees them: one live, the rest still, with no player in any. The list they
 * hang in is `rooms`'; the camera seen in the cube is `decor`'s; the rooms
 * themselves are built by `room`.
 */

export { type Taken, takeOf } from './lib/room-take';
export { openRoomPictures, type RoomPictures } from './ui/room-pictures';
