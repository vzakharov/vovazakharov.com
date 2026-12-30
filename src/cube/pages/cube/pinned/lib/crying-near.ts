import type { WithId } from '@/kernel/shared/typings';

import type { AtEpoch } from '@/cube/shared/lib/clock';
import type { Altered, Pinned } from '@/cube/entities/ledger';
import {
  restroomTime,
  type Room,
  roomKey,
  type Setting,
} from '@/cube/entities/world';
import { madeOf } from '@/cube/features/creatures';
import {
  type PacedRoom,
  pinSpotIn,
  restroomClockIn,
} from '@/cube/features/decor';
import type { FromRoom } from '@/cube/features/happenings';
import { LAWS } from '@/cube/features/sound';

import { around } from '../../others';
import { type Cry, cryAt } from './cry';
import { sheetId } from './twitch';

/** A drawing that cries by night, where it hangs and by what clock. */
type Crier = WithId & PacedRoom & FromRoom<'cry'> & { isMade: boolean };

/** The cries given or about to be about an ear in `ear`'s room, by the `drawings` pinned up. */
export type CryingNear = (
  ear: Room,
  drawings: Altered['drawings'],
  at: AtEpoch,
) => Cry[];

/**
 * Finds the cries by `settingAt`, a room as it stands. They are looked for as
 * far as one is heard, seen or not: a restroom's door is mostly shut, and a cry
 * comes through it to everybody who stands outside. One a creature was made of
 * cries of an evening alone: by night what cried is out.
 */
export function cryingNear(settingAt: (room: Room) => Setting): CryingNear {
  let looked: { from: string; drawings: Altered['drawings'] } | null = null;
  let criers: Crier[] = [];
  const crierIn = (room: Room, pinned: Pinned | undefined): Crier[] => {
    if (pinned === undefined || pinned.fate !== undefined) return [];
    const setting = settingAt(room);
    const spot = pinSpotIn(setting);
    const clock = restroomClockIn(setting);
    if (spot === null || clock === null) return [];
    const { u, v } = spot.at;
    const id = sheetId(roomKey(room), pinned);
    const { pace } = clock;
    const isMade = madeOf(roomKey(room), pinned) !== null;
    return [
      { id, room, pace, isMade, cue: 'cry', source: [u, spot.hungAt, v] },
    ];
  };
  return (ear, drawings, at) => {
    const from = roomKey(ear);
    if (looked?.from !== from || looked.drawings !== drawings) {
      looked = { from, drawings };
      const near = new Map<string, Room>();
      around(near, ear, LAWS.cry.carries);
      criers = [...near].flatMap(([key, room]) =>
        crierIn(room, drawings.get(key)),
      );
    }
    return criers.flatMap(({ id, pace, isMade, ...where }) => {
      const cry = cryAt(id, pace, at);
      if (cry === null) return [];
      const begins = { epochMs: cry.sinceEpoch * 1000 };
      const isOut = isMade && restroomTime(pace, begins).untilNight === 0;
      return isOut ? [] : [{ ...cry, ...where }];
    });
  };
}
