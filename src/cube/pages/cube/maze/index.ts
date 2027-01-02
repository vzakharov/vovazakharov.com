/**
 * The planted maze made ready ahead of the player, in workers where it can be,
 * with what players have taken since still in it. How it is laid is `world`'s,
 * what furnishes a room `decor`'s.
 */

export { equippedIn, type RoomHeld, roomHeldIn } from './lib/room-held';
export { viewFrom } from './lib/room-seen';
export { throughHoles } from './lib/rooms-about';
export { plantedWelcome } from './lib/welcome';
export { servicesNear } from './ui/lines-ahead';
export { isLaid, layAhead, readyAhead, walkAhead } from './ui/maze-ahead';
export { openPortalsNear } from './ui/portals-near';
