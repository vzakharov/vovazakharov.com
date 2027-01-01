/**
 * The planted maze made ready ahead of the player, in workers where it can be,
 * with what players have taken since still in it. How it is laid is `world`'s,
 * what furnishes a room `decor`'s.
 */

export { equippedIn, heldIn, type RoomHeld } from './lib/room-held';
export { viewFrom } from './lib/room-seen';
export { throughHoles } from './lib/rooms-about';
export { plantedWelcome } from './lib/welcome';
export { furnishRound, isLaid, layAhead, readyAhead } from './ui/maze-ahead';
export { openPortalsNear } from './ui/portals-near';
