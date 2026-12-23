import type { Clock } from '@/nature/shared/lib/seen';

import type { Altered, Setting } from '@/cube/entities/world';

import { figure, mannequin } from './figures';
import { corner, door, unfolding } from './fixtures';
import { type HappeningKind, type Pace, PACES } from './kinds';
import { balloon, chairs } from './lingering';
import { ball, cat, paper } from './passing';
import { mannequinIn, playing } from './schedule';
import { shower } from './shower';
import {
  type Act,
  type Happening,
  NOTHING,
  type PortalsNear,
  type Ringing,
} from './staging';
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

const HOUR = 3600;

/** `clock`'s instant as seconds since the epoch. */
export const secondsAt = ({ hour, seconds }: Clock): number =>
  hour * HOUR + seconds;

/**
 * What goes on by itself in `setting`'s room on floor `n` at `clock`: the
 * quads of that instant in the room's frame and the sounds it is making. A
 * function of the room, the instant and the `mannequins` players have set
 * loose alone — never of who is there or where they look — so everyone in a
 * place at a moment gets one answer, once `portalNear` has answered for it;
 * nearly always it is `NOTHING` itself. Only a viewer with the room's phone
 * `offHook`, in their own hand, has it otherwise.
 */
export function happening(
  setting: Setting,
  n: number,
  clock: Clock,
  portalNear: PortalsNear,
  mannequins: Altered['mannequins'],
  offHook = false,
): Happening {
  const now = secondsAt(clock);
  const others = PACE_NAMES.map((pace) =>
    playing(setting, n, pace, now),
  ).filter((plan) => plan?.kind !== 'mannequin');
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
