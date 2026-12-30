import type { AtEpoch } from '@/cube/shared/lib/clock';
import type { Altered, Pinned } from '@/cube/entities/ledger';
import {
  type InRoomOf,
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
import type { Lasting, Resounding } from '@/cube/features/happenings';
import { LAWS } from '@/cube/features/sound';
import { cryOf } from '@/cube/features/voice';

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

/** A drawing that cries by night, in what voice, where it hangs and by what clock. */
type Crier = PacedRoom &
  Resounding<'cry'> & {
    voiced: ReturnType<typeof cryOf>;
    isMade: boolean;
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
    const creature = madeOf(pinned);
    const isMade = creature !== null;
    return [
      {
        id,
        room,
        pace,
        isMade,
        cue: 'cry',
        source: [u, spot.hungAt, v],
        voiced: cryOf(creature?.name ?? null),
        muffledAt: isMade ? THROUGH_PAPER.made : THROUGH_PAPER.undecided,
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
    return criers.flatMap(({ pace, isMade, voiced, ...crier }) => {
      const cry = cryAt(crier.id, pace, at);
      if (cry === null) return [];
      const { voice, ...given } = cry;
      const begins = { epochMs: given.sinceEpoch * 1000 };
      const isOut = isMade && restroomTime(pace, begins).untilNight === 0;
      const made = (rate: number) => voiced(voice, given.seconds, rate);
      return isOut ? [] : [{ ...crier, ...given, made }];
    });
  };
}
