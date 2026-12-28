/** The page playing by itself. */
import type { Room } from '@/cube/entities/world';

import { strolled } from '@/cube-backend/features/simulated-player';

import type { Scene } from '@/hide-and-seek/widgets/round';

/** Rooms off at which one that comes has a match struck. */
const NEAR = 1.3;
/** How near a room's middle is there, in room sides. */
const THERE = 0.05;

/** Where one who strolls goes next, as an angle, and whether they strike a match, each from the last. */
export function stroller(): (scene: Scene) => {
  go: number | null;
  strikes: boolean;
} {
  let way: { to: Room; from: Room } | null = null;
  return ({ level, player, room, revenants }) => {
    if (way?.to.n !== room.n) way = { to: room, from: room };
    const middle = level.spotOf(way.to, 0.5, 0.5);
    const [east, south] = [middle.x - player.x, middle.y - player.y];
    const isThere = Math.hypot(east, south) < THERE;
    if (isThere) {
      const { to, from } = way;
      way = { to: strolled(to, from, Math.random()), from: to };
    }
    return {
      go: isThere ? null : Math.atan2(south, east),
      strikes: revenants.some(
        ({ x, y, hides }) =>
          !hides && Math.hypot(x - player.x, y - player.y) < NEAR,
      ),
    };
  };
}
