import { EYE_HEIGHT } from '@/cube/shared/lib/body';
import type { Setting, Standing } from '@/cube/entities/world';
import { pinSpotIn } from '@/cube/features/decor';

/** Room sides from the sheet at which one stands: in its stall, the door behind. */
const AWAY = 0.24;

/** Where to stand in `setting`'s restroom to have the drawing that hangs there before the eye. */
export function standAtPin(setting: Setting): Standing {
  const pin = pinSpotIn(setting);
  if (pin === null) throw new Error('Drawings hang in restrooms alone');
  const { at, facing, hungAt } = pin;
  return {
    ...setting.room,
    u: at.u + facing.u * AWAY,
    v: at.v + facing.v * AWAY,
    yaw: Math.atan2(-facing.v, -facing.u),
    elevation: Math.atan2(hungAt - EYE_HEIGHT, AWAY),
  };
}
