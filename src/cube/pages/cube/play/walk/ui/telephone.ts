import type { Hushing } from '@/kernel/shared/typings';

import type { Rated, Rendering } from '@/sound/shared/signal';

import {
  type InRoomOf,
  type Pose,
  type Room,
  roomKey,
  type Setting,
  type Vec3,
} from '@/cube/entities/world';
import { phoneIn, type Ringing } from '@/cube/features/happenings';
import { type Aim, isStanding, type Player } from '@/cube/features/player';
import {
  type Follower,
  type Following,
  isWhole,
  piecework,
} from '@/cube/features/sound';
import { callFor, calling } from '@/cube/features/voice';

import type { WithOffHook } from '../../../scene';
import type { Way } from '../../reach';

/** The phone in the player's hand, and what is on the line. */
type OffHook = InRoomOf &
  Ringing & {
    /** Seconds since the epoch it was picked up at. */
    pickedUp: number;
    call: Rendering;
    ear: Follower<'call'> | null;
    /** Seconds since the epoch the line goes at, once the call is heard. */
    goesAt: number | null;
  };

/**
 * The phones that ring in the rooms, for the one hand that may answer them:
 * the player's own, so that a phone answered goes on ringing for everyone
 * else. The same ring has the same call for whoever answers it, but for their
 * own name in it.
 */
export type Telephone = Hushing &
  WithOffHook & {
    /** Where the phone ringing in the room of a body at `pose` stands. */
    ringing: (pose: Pose, nowMs: number) => Vec3 | null;
    /**
     * Takes a press of the hand of `player` at `aim`, unless it is for
     * something else: it answers the phone it is at, or hangs up the one in
     * hand.
     */
    press: (player: Player, aim: Aim | null, nowMs: number) => boolean;
    /** What a press at `aim` would do about a phone, if anything. */
    way: (aim: Aim | null) => Way | null;
    /** A frame of the call: hangs up once it is over, or the cord is out of length. */
    follow: (pose: Pose, nowMs: number) => void;
  };

/** Has the phones of the rooms. */
export type WithPhone = { phone: Telephone };

type TelephoneOptions = Rated & {
  scape: Following;
  /** The hand on the phone, taking it up or putting it down. */
  clack: () => void;
  /** Cuts the ring sounding in `room`, if one is. */
  unring: (room: Room) => void;
  settingAt: (room: Room) => Setting;
  word: (path: string) => number;
  /** The player's public name, null while they have none. */
  nameOf: () => string | null;
};

/** Seconds from picking up to the first word, and from the last to the line going. */
const HUSH = { before: 0.9, after: 1.1 } as const;

/** How long the cord is, in room sides. */
const CORD = 0.6;

/** How loud the line is against the ear, and where: at the right one. */
const AT_EAR = {
  position: [1, 0, -0.3],
  dulledAt: 20_000,
  reverb: 0,
  levels: { call: 0.5 },
} as const;

/** Seconds a call cut short takes to go. */
const CUT = 0.03;

const nothing = (): void => {
  // There is no phone.
};

/** For a walk that hears nothing: no phone rings, so none is answered. */
export const NO_PHONE: Telephone = {
  ringing: () => null,
  press: () => false,
  way: () => null,
  follow: nothing,
  offHook: () => null,
  stop: nothing,
};

export function telephone({
  scape,
  clack,
  unring,
  settingAt,
  word,
  nameOf,
  rate,
}: TelephoneOptions): Telephone {
  const works = piecework();
  let inHand: OffHook | null = null;

  /** The room last asked about: every frame asks about the same one. */
  let asked: { key: string; setting: Setting } | null = null;

  const ringAt = (pose: Pose, nowMs: number): Ringing | null => {
    const key = roomKey(pose);
    if (asked?.key !== key) asked = { key, setting: settingAt(pose) };
    return phoneIn(asked.setting, pose.n, nowMs / 1000);
  };

  const hangUp = (): void => {
    works.stop();
    inHand?.ear?.letGo(CUT);
    inHand = null;
    clack();
  };

  return {
    ringing: (pose, nowMs) => ringAt(pose, nowMs)?.phone ?? null,
    press: (player, aim, nowMs) => {
      if (inHand !== null) {
        hangUp();
        return true;
      }
      const { pose } = player;
      const ringing =
        aim?.at === 'phone' && isStanding(player) ? ringAt(pose, nowMs) : null;
      if (ringing === null) return false;
      const { n, x, y } = pose;
      const room = { n, x, y };
      const seed = word(`phone/${roomKey(room)}/${ringing.ring}`);
      const call = calling(callFor(n, seed, nameOf()), rate);
      works.add(call);
      unring(room);
      clack();
      inHand = {
        room,
        ...ringing,
        pickedUp: nowMs / 1000,
        call,
        ear: null,
        goesAt: null,
      };
      return true;
    },
    way: (aim) =>
      inHand === null ? (aim?.at === 'phone' ? 'answer' : null) : 'hang-up',
    follow: (pose, nowMs) => {
      if (inHand === null) return;
      const now = nowMs / 1000;
      const { room, phone, pickedUp, call, goesAt } = inHand;
      const gone =
        roomKey(room) !== roomKey(pose) ||
        Math.hypot(phone[0] - pose.u, phone[2] - pose.v) > CORD;
      if (gone || (goesAt !== null && now >= goesAt)) {
        hangUp();
        return;
      }
      if (goesAt !== null || !isWhole(call)) return;
      const after = Math.max(0, HUSH.before - (now - pickedUp));
      const ear = scape.follow(['call']);
      ear?.place(AT_EAR);
      ear?.play('call', call, { after });
      const lasts = call.samples.length / call.rate;
      inHand = { ...inHand, ear, goesAt: now + after + lasts + HUSH.after };
    },
    offHook: () => inHand?.room ?? null,
    stop: () => {
      works.stop();
      inHand?.ear?.letGo(CUT);
      inHand = null;
    },
  };
}
