import { pick } from '@/kernel/shared/lib/collections';
import type { WithLink } from '@/kernel/shared/typings';

import type { AtEpoch } from '@/cube/shared/lib/clock';
import {
  encodeAddress,
  planted,
  roomAt,
  settingOf,
  traits,
} from '@/cube/entities/world';
import type { Creature } from '@/cube/features/creatures';
import { type PacedRoom, restroomClockIn } from '@/cube/features/decor';
import { plantedWalls } from '@/cube/features/player';

import { standAtPin } from './stand-at-pin';

/** A creature as the page shows it: how the clock of its restroom runs, and the address of the cube that puts one before its drawing. */
export type Waking = Creature & PacedRoom & WithLink;

export type WithWaking = { waking: Waking };

/** A creature at an instant. */
export type WakingAt = AtEpoch & WithWaking;

export type WithWakings = { wakings: readonly Waking[] };

/** What the page shows of `creature`. */
export async function wakingOf(creature: Creature): Promise<Waking> {
  const { restroom } = creature;
  const room = roomAt(restroom);
  const setting = settingOf(plantedWalls, traits(planted.seed), room, null);
  const clock = restroomClockIn(setting);
  if (clock === null) throw new Error(`${restroom} is no restroom`);
  const address = await encodeAddress(planted, {
    hatch: null,
    fell: 1,
    at: standAtPin(setting),
  });
  return {
    ...creature,
    room,
    ...pick(clock, 'pace'),
    href: `/cube#${address}`,
  };
}
