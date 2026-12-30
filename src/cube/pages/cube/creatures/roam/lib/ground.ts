import type { WithTall } from '@/kernel/shared/typings';

import { themeOf } from '@/cube/entities/theme';
import type { Setting } from '@/cube/entities/world';
import { equipped } from '@/cube/features/decor';

import { type Floor, floorOf } from './floor';

const known = new WeakMap<Setting, Map<number, Floor>>();

/** The floor of a room, furnished as it is, for whoever is so `tall`: worked out once for each height. */
export function groundIn(setting: Setting, { tall }: WithTall): Floor {
  const floors = known.get(setting) ?? new Map<number, Floor>();
  known.set(setting, floors);
  const found = floors.get(tall);
  if (found !== undefined) return found;
  const { quads } = equipped(setting, themeOf(setting.room.n));
  const floor = floorOf({ setting, quads, tall });
  floors.set(tall, floor);
  return floor;
}
