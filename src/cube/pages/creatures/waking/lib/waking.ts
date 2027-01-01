import { pick } from '@/kernel/shared/lib/collections';
import type { WithLink } from '@/kernel/shared/typings';

import type { AtEpoch } from '@/cube/shared/lib/clock';
import {
  encodeAddress,
  planted,
  roomAt,
  type Standing,
} from '@/cube/entities/world';
import type { Creature } from '@/cube/features/creatures';
import { type PacedRoom, restroomClockIn } from '@/cube/features/decor';
import { plantedSetting } from '@/cube/features/player';

import { standAtPin } from './stand-at-pin';

/** A creature as the page shows it: the `restroom` its drawing hangs in, how the clock there runs, and the address of the cube that puts one before the drawing. */
export type Waking = Creature & PacedRoom & WithLink;

export type WithWaking = { waking: Waking };

export type WakingAt = AtEpoch & WithWaking;

export type WakingsAt = AtEpoch & { wakings: readonly Waking[] };

/** The address of the cube that puts one where `at` says. */
export async function cubeAt(at: Standing): Promise<string> {
  const address = await encodeAddress(planted, { hatch: null, fell: 1, at });
  return `/cube#${address}`;
}

export async function wakingOf(
  creature: Creature,
  restroom: string,
): Promise<Waking> {
  const room = roomAt(restroom);
  const setting = plantedSetting(room);
  const clock = restroomClockIn(setting);
  if (clock === null) throw new Error(`${restroom} is no restroom`);
  return {
    ...creature,
    restroom,
    room,
    ...pick(clock, 'pace'),
    href: await cubeAt(standAtPin(setting)),
  };
}
