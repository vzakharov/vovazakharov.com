import { clamp } from '@/scene/shared/lib/ease';

import { TALK, type Written } from '@/cube/shared/backend-protocol';

import type { CanBegin, Heard } from '../../listening';
import { signOf, SIGNS } from '../../signs';
import { median, nearestIn, percentile } from '../../spectrum';
import { costOf, type Seen, seenIn } from './cost';
import { learning } from './room';

/** What a new sign costs: the dearer, the fewer are written, and the rougher. */
const FRESH = 1.6;

/** Frames past one that its sign is settled by. */
const SIGN_AHEAD = 5;

/** Frames of a sign settled before it is told, for how high and loud it is to be judged. */
const JUDGED = 4;

/** Semitones between one height a sign can sit at and the next. */
const STEP = 1.5;

/** How loud each way of being loud is, in decibels under the speaker's loudest. */
const LOUDS = [-14, -7, -1] as const;

/** The sign `sign` over the frames `seen`, from frame `at` of the press. */
function judged(sign: number, at: number, seen: readonly Seen[]): Written {
  const { kind } = signOf(sign);
  if (kind === 'rest') return { sign, at, high: 0, loud: 0 };
  const isToned = kind !== 'hiss';
  const level = seen.map(({ voiced, hissed }) => (isToned ? voiced : hissed));
  const high = isToned ? median(seen.map((frame) => frame.overMid)) : 0;
  return {
    sign,
    at,
    high: clamp(Math.round(high / STEP), -TALK.highs, TALK.highs) + 0,
    loud: nearestIn(LOUDS, percentile(level, 0.8)),
  };
}

/** A sign being held: which, since when, and what was seen of it until it is told. */
type Held = { sign: number; heldFrom: number; seen: Seen[]; isTold: boolean };

/** A press of the key being written: the cheapest signs for what was heard, a new one costing `FRESH`. */
function press() {
  /** The frames whose sign is not settled, and the one each would have come from, by the sign it would be. */
  const open: Array<{ seen: Seen; from: number[] }> = [];
  /** How many frames are settled. */
  let settled = 0;
  let costs = SIGNS.map(() => 0);
  let held: Held | null = null;

  /** The signs of every frame of `open`, as things look now. */
  const path = (): number[] => {
    let sign = costs.indexOf(Math.min(...costs));
    const signs: number[] = [];
    for (const { from } of open.toReversed()) {
      signs.push(sign);
      sign = from[sign] ?? sign;
    }
    return signs.toReversed();
  };

  /** Settles the first of `open`, and answers with what can be told by that. */
  const settle = (): Written[] => {
    const signs = path();
    const [sign] = signs;
    const first = open.shift();
    if (sign === undefined || first === undefined) return [];
    const out: Written[] = [];
    if (held?.sign !== sign) {
      if (held !== null && !held.isTold) {
        out.push(judged(held.sign, held.heldFrom, held.seen));
      }
      held = { sign, heldFrom: settled, seen: [], isTold: false };
    }
    settled += 1;
    held.seen.push(first.seen);
    if (!held.isTold && held.seen.length === JUDGED) {
      // The frames past it that look to be of the same sign say more of it.
      const more = signs.slice(1).findIndex((other) => other !== sign);
      const ahead = open.slice(0, more === -1 ? open.length : more);
      out.push(
        judged(sign, held.heldFrom, [
          ...held.seen,
          ...ahead.map(({ seen }) => seen),
        ]),
      );
      held = { ...held, seen: [], isTold: true };
    }
    return out;
  };

  return {
    add: (seen: Seen): Written[] => {
      const low = Math.min(...costs);
      const lowest = costs.indexOf(low);
      const from = costs.map((cost, sign) =>
        cost <= low + FRESH ? sign : lowest,
      );
      costs = SIGNS.map(
        (sign, i) =>
          costOf(sign, seen) + Math.min(costs[i] ?? 0, low + FRESH) - low,
      );
      open.push({ seen, from });
      return open.length > SIGN_AHEAD ? settle() : [];
    },
    end: (): Written[] => {
      const out: Written[] = [];
      while (open.length > 0) out.push(...settle());
      if (held !== null && !held.isTold) {
        out.push(judged(held.sign, held.heldFrom, held.seen));
      }
      return out;
    },
  };
}

/** Somebody's speech being written. */
export type Writer = CanBegin & {
  /** The next frames heard, answered with the signs that can be told by now, `SIGN_AHEAD + JUDGED` frames late at most. */
  write: (frames: readonly Heard[]) => Written[];
  /** The last of the press. */
  end: () => Written[];
};

export function writing(): Writer {
  const roomAt = learning();
  let now = press();
  return {
    begin: () => {
      now = press();
    },
    write: (frames) =>
      frames.flatMap((frame) => now.add(seenIn(roomAt(frame), frame))),
    end: () => now.end(),
  };
}
