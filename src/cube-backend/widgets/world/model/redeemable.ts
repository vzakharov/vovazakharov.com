import { roomKey } from '@/cube/entities/world';
import { pensFor, pinPriceOf, restroomOf } from '@/cube/features/cubons';
import { arrivedInStall, pinSpotIn } from '@/cube/features/decor';

import { type Redeemable, rolled } from '@/cube-backend/features/orders';

/** What `cubons` has one come to, and where `decor` has the stall, for orders to go by. */
export const REDEEMABLE: Redeemable = {
  pensFor,
  pinPriceOf,
  restroomOf: (cubon, isTaken) => restroomOf(rolled, cubon, isTaken),
  stallIn: (setting) => {
    const { room } = setting;
    const key = roomKey(room);
    const spot = pinSpotIn(setting);
    if (spot === null) throw new Error(`${key} is no restroom`);
    const { u, v, yaw, eyeAbove, scale } = arrivedInStall(room, spot);
    return { room: key, u, v, yaw, eyeAbove, scale };
  },
};
