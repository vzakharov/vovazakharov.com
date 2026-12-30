import type { AtEpoch } from '@/cube/shared/lib/clock';
import type { Altered, Pinned } from '@/cube/entities/ledger';
import {
  type InRoomOf,
  restroomTime,
  type Room,
  roomKey,
  type Setting,
} from '@/cube/entities/world';
import { type Creature, madeOf } from '@/cube/features/creatures';
import {
  type PacedRoom,
  pinSpotIn,
  restroomClockIn,
} from '@/cube/features/decor';
import type { Lasting, Resounding } from '@/cube/features/happenings';
import { LAWS } from '@/cube/features/sound';
import type { ShutIn } from '@/cube/features/voice';

import { around } from '../../others';
import { cryAt } from './cry';
import { sheetId } from './twitch';

/** A drawing's cry, and the room it hangs in. */
type Cry = Lasting<'cry'> & InRoomOf;

/**
 * The hertz above which little of a cry gets out of the paper it is shut in. A
 * creature knows its own voice, and more of it is heard.
 */
const THROUGH_PAPER = { undecided: 800, made: 1700 };

/** A drawing that cries by night, whose it is, where it hangs and by what clock. */
type Crier = PacedRoom &
  Resounding<'cry'> & {
    creature: Creature | null;
  };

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
 * cries of an evening alone: by night what cried is out. What with is
 * `cryBefore`'s, null for as long as that is not to be had.
 */
export function cryingNear(
  settingAt: (room: Room) => Setting,
  cryBefore: (creature: Creature | null, night: number) => ShutIn | null,
): CryingNear {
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
    const creature = madeOf(pinned);
    return [
      {
        id,
        room,
        pace,
        creature,
        cue: 'cry',
        source: [u, spot.hungAt, v],
        muffledAt:
          creature === null ? THROUGH_PAPER.undecided : THROUGH_PAPER.made,
      },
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
    return criers.flatMap(({ pace, creature, ...crier }) => {
      const cry = cryAt(crier.id, pace, at);
      if (cry === null) return [];
      const { voice, ...given } = cry;
      const begins = { epochMs: given.sinceEpoch * 1000 };
      const { untilNight, night } = restroomTime(pace, begins);
      if (creature !== null && untilNight === 0) return [];
      const cried = cryBefore(creature, night);
      if (cried === null) return [];
      const made = (rate: number) => cried(voice, given.seconds, rate);
      return [{ ...crier, ...given, made }];
    });
  };
}
