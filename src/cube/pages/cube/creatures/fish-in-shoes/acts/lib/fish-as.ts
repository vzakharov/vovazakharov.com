import type { Vec3 } from '@/cube/entities/world';
import { heading } from '@/cube/features/happenings';

import {
  bodyPlacing,
  type Fish,
  footPlacing,
  type Leg,
  type Limb,
  MOUTH_CORNER,
  onShoe,
  type Placing,
  rootOf,
} from '../../figure';
import type { Being } from './being';

/** A leg of it as it is out in the room, on a `body` that is there or still on its sheet. */
function limbOf(being: Being, leg: Leg, body: Placing): Limb {
  const { stands, feet, left, shoes, knees, toes } = being;
  const { perUnit: size, yaw } = stands;
  const { pulls, ...shoe } = shoes[leg];
  const own = left[leg];
  const stood = own ?? feet[leg];
  const root = body(rootOf(leg));
  const foot = footPlacing(leg, feet[leg], size);
  const bend: Vec3 = heading(yaw)([knees * size, 0, 0]);
  return {
    belly: root,
    knee: bend,
    foot,
    toes: own === null ? null : toes,
    shoe: {
      ...shoe,
      pulled:
        pulls > 0
          ? { to: onShoe(leg, stood, size, body(MOUTH_CORNER)), share: pulls }
          : null,
    },
    shoeAt: own === null ? foot : footPlacing(leg, own, size),
    perUnit: size,
    thins: 1,
  };
}

/** All of it, as it is out in the room. */
export function fishAs(being: Being): Fish {
  const { stands, holds: stance, wags: phase } = being;
  const body = bodyPlacing(stands, stance, phase);
  return {
    holds: stance,
    body,
    crown: body,
    limbs: {
      front: limbOf(being, 'front', body),
      back: limbOf(being, 'back', body),
    },
  };
}
