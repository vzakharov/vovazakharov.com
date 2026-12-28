/**
 * The planted maze made ready ahead of the player, in workers where it can be,
 * and remembered: walls laid, rooms furnished, the nearest portals found. How a
 * maze is laid is `world`'s, what furnishes a room `decor`'s; what players have
 * taken since is still there here, and `ledger`'s to tell.
 */

export {
  equippedIn,
  heldIn,
  rolledTraits,
  type RoomHeld,
} from './lib/room-held';
export { throughHoles } from './lib/rooms-about';
export { plantedWelcome } from './lib/welcome';
export { furnishRound, isLaid, layAhead, readyAhead } from './ui/maze-ahead';
export { openPortalsNear } from './ui/portals-near';
