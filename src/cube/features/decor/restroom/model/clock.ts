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

/** A restroom's clock: the room, where on its walls it hangs, and how it runs. */
export type RestroomClock = InRoomOf &
  RestroomPlan['clock'] & { pace: RestroomPace };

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
