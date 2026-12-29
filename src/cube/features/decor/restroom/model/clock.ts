import { pick } from '@/kernel/shared/lib/collections';

import type { AtEpoch } from '@/cube/shared/lib/clock';
import {
  type InRoomOf,
  type Quad,
  type RestroomPace,
  restroomPace,
  restroomTime,
  type Setting,
} from '@/cube/entities/world';

import { clockHands } from '../../clock';
import { toolsFor } from '../../tools';
import { type RestroomPlan, restroomPlan } from './plan';
import { hungOn } from './runs';

/** A restroom, and how its clock runs. */
export type PacedRoom = InRoomOf & { pace: RestroomPace };

/** A restroom's clock: its room, how it runs, and where on the walls it hangs. */
export type RestroomClock = PacedRoom & RestroomPlan['clock'];

/** The clock of `setting`'s restroom; null in any other room. */
export const restroomClockIn = (setting: Setting): RestroomClock | null =>
  setting.isRestroom
    ? {
        ...pick(setting, 'room'),
        ...restroomPlan(setting).clock,
        pace: restroomPace(setting.room, setting.grain),
      }
    : null;

/** The hands of `clock` as they stand at an instant, in its room's frame. */
export const clockHandQuads = (clock: RestroomClock, at: AtEpoch): Quad[] =>
  hungOn(
    clock,
    clockHands(
      toolsFor(clock.room),
      clock,
      restroomTime(clock.pace, at).oclock,
    ),
    clock.midway,
  );
