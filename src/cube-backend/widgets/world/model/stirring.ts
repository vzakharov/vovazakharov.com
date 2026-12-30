import { EYE_HEIGHT } from '@/cube/shared/lib/body';
import { portalNear, roomKey } from '@/cube/entities/world';
import {
  lightableIn,
  mannequinFeet,
  mannequinYaw,
  POINTS_WITHIN,
  sheetIn,
} from '@/cube/features/happenings';

import type { Beings } from '@/cube-backend/features/beings';
import { rolled, type Stirring } from '@/cube-backend/features/orders';

/** Has a mannequin be one of `beings` from the moment it is set alight. */
const lightableTo =
  ({ ignite }: Beings): Stirring['lightableIn'] =>
  (setting) => {
    const { room } = setting;
    const portal = portalNear(rolled, room, POINTS_WITHIN);
    return (epochMs, mannequins) => {
      const now = epochMs / 1000;
      const standing = lightableIn(setting, room.n, now, mannequins);
      if (standing === null) return null;
      return (account) => {
        const { beat, chance } = standing;
        const [u, , v] = mannequinFeet(setting, chance);
        const feet = {
          room: roomKey(room),
          u,
          v,
          eyeAbove: EYE_HEIGHT,
          scale: 1,
          yaw: mannequinYaw(setting, chance, portal),
        };
        ignite({ room, beat, feet, by: account }, epochMs);
      };
    };
  };

/** What `happenings` has go on in the rooms, for orders to meddle with. */
export const stirringOver = (beings: Beings): Stirring => ({
  sheetIn,
  lightableIn: lightableTo(beings),
});
