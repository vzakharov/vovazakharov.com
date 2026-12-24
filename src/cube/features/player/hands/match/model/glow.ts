import {
  burningAt,
  minus,
  plus,
  times,
  type Vec3,
} from '@/cube/entities/world';

import { type Player, viewOf } from '../../../body';
import { type Bright, type Flame, flameOf } from './flame';
import { matchPlaced } from './matches';
import { thrownFlame } from './thrown';

/**
 * The light of the flame a body holds or has just thrown: where it is from its
 * eye, along its room's axes in room sides, and how bright it is.
 */
export type Glow = Bright & { off: Vec3 };

/** The flame of `player`'s match, and its foot in the frame of their room. */
function burningOf(player: Player): (Flame & { foot: Vec3 }) | null {
  const { match, thrown, pose, act } = player;
  if (match?.state === 'lit') {
    const { match: at } = matchPlaced(pose, act, match);
    return {
      ...flameOf(match, pose.scale),
      foot: burningAt(at, pose.scale, match.burnt),
    };
  }
  const flame = thrown?.from.n === pose.n ? thrownFlame(thrown) : null;
  if (thrown === null || flame === null) return null;
  // The body may have walked on into another room since.
  const { x, y } = thrown.from;
  return {
    ...flame,
    foot: plus(flame.foot, [Number(x - pose.x), 0, Number(y - pose.y)]),
  };
}

/** The `Glow` of `player`'s match, null where none of theirs burns. */
export function glowOf(player: Player): Glow | null {
  const burning = burningOf(player);
  if (burning === null) return null;
  const { eye, up } = viewOf(player.pose);
  const { foot, reaches, bright } = burning;
  return { off: minus(plus(foot, times(up, reaches / 2)), eye), bright };
}
