import { pick } from '@/kernel/shared/lib/collections';

import { lerp, ramp, smooth } from '@/scene/shared/lib/ease';

import type { Setting } from '@/cube/entities/world';
import type { Stay } from '@/cube/features/creatures';
import { fittedIn, pinSpotIn } from '@/cube/features/decor';

import { facingYaw, type Standing } from '../../../roam';
import { offSheet } from '../../../scene';
import { type Gone, STEPS_EVERY } from '../../acts';
import { beforeStall, type Night, stoodAt } from '../../night';

/** How far out of the wall its sheet hangs on it stands in the stall, its back to that as it has come out and its face as it goes back in, in room sides. */
const IN_STALL = { out: 0.238, in: 0.246 };

/** From what second of its climb on it walks, out of the stall, and as many before the end back into it. */
export const LEAVES_STALL = 36;

/** Where it stands in its stall, with its back to the sheet or before it. */
function inStall(setting: Setting, isOut: boolean): Standing {
  const spot = pinSpotIn(setting);
  if (spot === null) throw new Error('A fish with no sheet to go to');
  const [u, , v] = offSheet(spot, [isOut ? IN_STALL.out : IN_STALL.in, 0, 0]);
  return { u, v, yaw: facingYaw(spot) + (isOut ? 0 : Math.PI) };
}

/** Where it is between its stall and just outside that, by the share of the way out, whichever way it looks. */
function doorway(
  setting: Setting,
  isOut: boolean,
): (share: number) => Standing {
  const [stands, spot] = [inStall(setting, isOut), beforeStall(setting, isOut)];
  if (spot === null) throw new Error('A fish with no stall to go to');
  return (share) => {
    const eased = smooth(share);
    return {
      u: lerp(stands.u, spot.at.u, eased),
      v: lerp(stands.v, spot.at.v, eased),
      ...pick(stands, 'yaw'),
    };
  };
}

/** How many steps it takes in so many seconds. */
const stepsIn = (lasts: number): number =>
  Math.max(1, Math.round(lasts / STEPS_EVERY));

/** How it goes about the `stay` of a `night`, and what is just before and after that as if it went straight on. */
export function goneIn(
  { roundOf, planned }: Night,
  stay: Stay,
  setting: Setting,
  climbTakes: number,
): Gone {
  const round = roundOf(stay, setting);
  const { from, to, enters, leaves } = stay;
  const hasSheet = fittedIn(setting) !== null;
  const [wayOut, wayIn] = [
    enters === null && hasSheet ? doorway(setting, true) : null,
    leaves === null && hasSheet ? doorway(setting, false) : null,
  ];
  const within = (second: number): Standing => {
    const [into, left] = [second - from, to - second];
    if (wayOut !== null && into < climbTakes) {
      return wayOut(ramp(into, LEAVES_STALL, climbTakes));
    }
    if (wayIn !== null && left < climbTakes) {
      return wayIn(ramp(left, LEAVES_STALL, climbTakes));
    }
    return stoodAt(round, second);
  };
  /** Past a threshold it goes on as it came to it. */
  const beyond = (end: number, second: number): Standing => {
    const [on, before] = [within(end), within(2 * end - second)];
    return {
      u: 2 * on.u - before.u,
      v: 2 * on.v - before.v,
      ...pick(on, 'yaw'),
    };
  };
  let first = 0;
  for (const { during } of planned) {
    if (during === stay) break;
    first += stepsIn(during.to - during.from);
  }
  const each = (to - from) / stepsIn(to - from);
  return {
    at: (second) => {
      if (second < from)
        return enters === null ? within(from) : beyond(from, second);
      if (second > to) return leaves === null ? within(to) : beyond(to, second);
      return within(second);
    },
    beats: {
      at: (second) => first + (second - from) / each,
      of: (beat) => from + (beat - first) * each,
    },
  };
}
