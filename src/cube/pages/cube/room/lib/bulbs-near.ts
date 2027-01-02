import {
  type Built,
  bulbAt,
  bulbQuads,
  bulbsIn,
  inPlace,
  mouthsIn,
  placed,
  type Quad,
  type RolledTraits,
  type Room,
  type Vec3,
} from '@/cube/entities/world';

import type { Bulblit, TunnelLight } from '../../lens';

/** The share of a tunnel's bulbs that have gone out for good. */
const DEAD = 0.25;

/** What shines at a spot of a room that is at `origin` in the eye's frame. */
const shining = (
  { origin }: ReturnType<typeof placed>,
  [u, up, v]: Vec3,
  sign: 1 | -1,
  word: number,
): TunnelLight => ({
  light: [origin[0] + u, origin[1] + up, origin[2] + v, sign],
  word,
});

/** The bulbs of the tunnels among `rooms` of the floor of an eye in room `eye`, in its frame: drawn, and as they light it. */
export function bulbsNear(
  eye: Room,
  rooms: readonly Room[],
  walls: Built,
  rolled: RolledTraits,
): Bulblit & { quads: Quad[] } {
  const quads: Quad[] = [];
  const bulbs: TunnelLight[] = [];
  for (const room of rooms) {
    const footing = walls.footingOf(room);
    const place = placed(eye, room);
    for (const [nth, bulb] of bulbsIn(walls, footing, room).entries()) {
      const { lamp, grain } = rolled.room.at(room);
      const isLit = lamp >= DEAD;
      quads.push(...inPlace(bulbQuads(bulb, isLit), place));
      if (isLit) bulbs.push(shining(place, bulbAt(bulb), 1, grain + nth));
    }
    for (const mouth of mouthsIn(footing))
      bulbs.push(shining(place, mouth, -1, 0));
  }
  return { quads, bulbs };
}
