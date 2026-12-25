import { pick } from '@/kernel/shared/lib/collections';

import type { Clock } from '@/nature/shared/lib/seen';

<<<<<<< HEAD
import type { Altered } from '@/cube/entities/ledger';
import type { Setting } from '@/cube/entities/world';
=======
import type { Counted } from '@/cube/shared/lib/clock';
import {
  type LooseSheet,
  type Meddled,
  roomKey,
  type Setting,
} from '@/cube/entities/world';
>>>>>>> origin/main

import {
  type Act,
  figure,
  type Happening,
  type HappeningKind,
  mannequin,
  mannequinIn,
  NOTHING,
  type Pace,
  PACES,
  playing,
  type PortalsNear,
  type Ringing,
  shower,
} from '../../staging';
import { corner, door, unfolding } from './fixtures';
import { balloon, chairs } from './lingering';
import { ball, cat, paper, sheetAt } from './passing';
import { hand, shadow } from './traces';
import { footsteps, knock, phone, ringOf } from './unseen';

export const ACTS: Readonly<Record<HappeningKind, Act>> = {
  ball,
  paper,
  cat,
  phone,
  knock,
  footsteps,
  door,
  figure,
  shadow,
  hand,
  unfolding,
  corner,
  balloon,
  chairs,
  mannequin,
  shower,
};

const PACE_NAMES = Object.keys(PACES).filter(
  (name): name is Pace => name in PACES,
);

/** Whether somebody has picked up the sheet blowing through `setting`'s room in `beat`. */
const isPicked = (
  { room }: Setting,
  { beat }: Counted,
  sheets: Meddled['sheets'],
): boolean => sheets.get(roomKey(room)) === beat;

const HOUR = 3600;

/** `clock`'s instant as seconds since the epoch. */
export const secondsAt = ({ hour, seconds }: Clock): number =>
  hour * HOUR + seconds;

/**
 * What goes on by itself in `setting`'s room on floor `n` at `clock`: the
 * quads of that instant in the room's frame and the sounds it is making. A
 * function of the room, the instant, the `mannequins` players have set loose
 * and the `sheets` they have picked up alone — never of who is there or where
 * they look — so everyone in a place at a moment gets one answer, once
 * `portalNear` has answered for it; nearly always it is `NOTHING` itself. Only
 * a viewer with the room's phone `offHook`, in their own hand, has it
 * otherwise.
 */
export function happening(
  setting: Setting,
  n: number,
  clock: Clock,
  portalNear: PortalsNear,
  { mannequins, sheets }: Meddled,
  offHook = false,
): Happening {
  const now = secondsAt(clock);
  const others = PACE_NAMES.map((pace) =>
    playing(setting, n, pace, now),
  ).filter(
    (plan) =>
      plan?.kind !== 'mannequin' &&
      (plan?.kind !== 'paper' || !isPicked(setting, plan, sheets)),
  );
  const plans = [...others, mannequinIn(setting, n, now, mannequins)];
  const played = plans.flatMap((plan) => {
    if (plan === null) return [];
    const { kind, sinceEpoch, lastsFor, chance } = plan;
    return [
      ACTS[kind]({
        setting,
        n,
        sinceEpoch,
        lastsFor,
        age: now - sinceEpoch,
        chance,
        portalNear,
        offHook,
      }),
    ].filter((act) => act !== NOTHING);
  });
  const [only, ...more] = played;
  if (only === undefined) return NOTHING;
  if (more.length === 0) return only;
  return {
    quads: played.flatMap(({ quads }) => quads),
    sounds: played.flatMap(({ sounds }) => sounds),
  };
}

/**
 * The phone ringing in `setting`'s room on floor `n` at `now`, seconds since
 * the epoch, if one is; between two rings it still is.
 */
export function phoneIn(
  setting: Setting,
  n: number,
  now: number,
): Ringing | null {
  const plan = playing(setting, n, 'brief', now);
  return plan?.kind === 'phone' ? ringOf(plan, now) : null;
}

/**
 * The sheet of paper in `setting`'s room on floor `n` at `now`, seconds since
 * the epoch, if one is there that nobody has picked up, as `sheets` has it.
 */
export function sheetIn(
  setting: Setting,
  n: number,
  now: number,
  sheets: Meddled['sheets'],
): LooseSheet | null {
  const plan = playing(setting, n, 'brief', now);
  if (plan?.kind !== 'paper' || isPicked(setting, plan, sheets)) return null;
  return {
    as: 'haunted-sheet',
    ...pick(setting, 'room'),
    ...pick(plan, 'beat'),
    ...sheetAt(plan, now - plan.sinceEpoch),
  };
}
