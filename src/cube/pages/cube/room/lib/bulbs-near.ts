import { smoothstep } from '@/scene/shared/lib/ease';
import type { Distant } from '@/scene/shared/lib/plane';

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

import { type Bulblit, BULBS_MOST, type LitFrom } from '../../lens';

/** The share of a tunnel's bulbs that have gone out for good. */
const DEAD = 0.25;

/** How strong a bulb is, and a station's lamps at the mouth of a tunnel. */
const BULB = 16;
const MOUTH = -14;

/** From what share of the way to the nearest bulb that gives no light on they give less. */
const FADES_FROM = 0.7;

/** A light, and how far over the floor it is from the middle of the eye's room. */
type Shining = Distant & { light: LitFrom };

/** What shines so strong at a spot of a room that is at `origin` in the eye's frame. */
function shining(
  { origin }: ReturnType<typeof placed>,
  [u, up, v]: Vec3,
  strength: number,
): Shining {
  const [x, z] = [origin[0] + u, origin[2] + v];
  return {
    distance: Math.hypot(x - 0.5, z - 0.5),
    light: [x, origin[1] + up, z, strength],
  };
}

/** The bulbs of the tunnels among `rooms` of the floor of an eye in room `eye`, in its frame: drawn, and as they light it. */
export function bulbsNear(
  eye: Room,
  rooms: readonly Room[],
  walls: Built,
  rolled: RolledTraits,
): Bulblit & { quads: Quad[] } {
  const quads: Quad[] = [];
  const lights: Shining[] = [];
  for (const room of rooms) {
    const footing = walls.footingOf(room);
    const place = placed(eye, room);
    for (const bulb of bulbsIn(walls, footing, room)) {
      const isLit = rolled.room.at(room).lamp >= DEAD;
      quads.push(...inPlace(bulbQuads(bulb, isLit), place));
      if (isLit) lights.push(shining(place, bulbAt(bulb), BULB));
    }
    for (const mouth of mouthsIn(footing))
      lights.push(shining(place, mouth, MOUTH));
  }
  const nearest = lights.toSorted((a, b) => a.distance - b.distance);
  const end = nearest[BULBS_MOST]?.distance;
  return {
    quads,
    bulbs: nearest
      .slice(0, BULBS_MOST)
      .map(({ distance, light: [x, y, z, strength] }) => [
        x,
        y,
        z,
        end === undefined
          ? strength
          : strength * (1 - smoothstep(FADES_FROM * end, end, distance)),
      ]),
  };
}
