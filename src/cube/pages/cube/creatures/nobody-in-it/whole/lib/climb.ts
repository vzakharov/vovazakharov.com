import {
  amid,
  clamp01,
  lerp,
  ramp,
  smooth,
  smoothstep,
} from '@/scene/shared/lib/ease';

import { blended, plus, type Vec3 } from '@/cube/entities/world';
import type { Creature } from '@/cube/features/creatures';

import { facingYaw } from '../../../roam';
import { offSheet, PAPER_PIXEL } from '../../../scene';
import { heldOn, UNLEANING } from '../../acts';
import {
  hairPlaced,
  isHair,
  type Leg,
  offPaper,
  partsOf,
  PER_UNIT,
  placedAs,
  type Placing,
  STRAIGHT_HAIR,
} from '../../figure';
import {
  type Followed,
  hairAt,
  legAlone,
  STANDS_UP,
  type WayOut,
} from '../../outing';
import { type Being, facesOf } from './being';

/** One of the sheet's units on the paper, in room sides, and the middle of the sheet in the figure's own frame. */
const ON_PAPER = 1.6 * PAPER_PIXEL;
const [, MIDDLE_UP, MIDDLE_RIGHT] = offPaper({ x: 350, y: 500 }, 0);

/** How far off its wall what has just left the paper is, and how much of its depth it has there: enough for one line to be before another. */
const JUST_OFF = 0.002;
const FLAT = 0.08;

/** How a line leaves the paper: seconds from its first point to its last, seconds each of them is on its way, and how high that bows. */
type Leaving = { unwinds: number; wafts: number; bows: number };
const LEAVING: ReadonlyMap<string, Leaving> = new Map([
  // Each of the two is one long thread, drawn out of the paper by its end and wound up into what it is.
  ['bowl', { unwinds: 3.2, wafts: 2.4, bows: 0.03 }],
  ['beard', { unwinds: 5, wafts: 2.4, bows: 0.03 }],
  ['nose', { unwinds: 0, wafts: 0.5, bows: 0.03 }],
  ['moustache', { unwinds: 0, wafts: 0.5, bows: 0.03 }],
]);
const FRAIL: Leaving = { unwinds: 0.5, wafts: 0.55, bows: 0.02 };
const HOPPING: Leaving = { unwinds: 0, wafts: 0.85, bows: 0.05 };

/** When its eye falls through the frame that is too small for it, and is taken back in, and how far it hangs by then. */
const FALLS_THROUGH = { from: 27.5, to: 28.6, by: 0.075 };

/** How long a leg is on its way down to the pan, and when both let go of the paper. */
const REACHES = 2.3;
const LETS_GO = { from: 6.9, to: 7.5 };

/** What the straight hair does: it falls off the sheet beside the pan, `out` from the wall, stands there, and goes after the rest. */
const FALLEN = { takes: 0.75, out: 0.13, until: 48, comes: 6.4 };

/** What of the sheet's lines a part of the figure is, where that is not its name. */
const LINE_OF: ReadonlyMap<string, string> = new Map([
  ['upper-lip', 'lips'],
  ['lower-lip', 'lips'],
]);

/** The straight hair from second `at` of the climb, from where the `paper` has it: on the floor for a while, and then with the rest, who are `last` seen there. */
function falling(
  t: number,
  at: number,
  { lines }: Creature,
  { spot }: WayOut,
  paper: Placing,
  last: Placing,
): Placing {
  const [, high] = partsOf(lines).hairs.get(STRAIGHT_HAIR)?.grows ?? [0, 0, 0];
  const [u, , v] = offSheet(spot, [FALLEN.out, 0, 0]);
  const floor = hairPlaced(
    lines,
    STRAIGHT_HAIR,
    heldOn({ u, v, yaw: facingYaw(spot) }, UNLEANING),
    { pushed: [0, -high, 0], twisted: STANDS_UP, folded: 0 },
  );
  const fell = ramp(t, at, at + FALLEN.takes);
  const comes = ramp(t, FALLEN.until, FALLEN.until + FALLEN.comes);
  return (point, along) => {
    const [from, to] = [paper(point, along), floor(point, along)];
    if (comes === 0) {
      const [x, , z] = blended(from, to, smooth(fell));
      return [x, lerp(from[1], to[1], fell ** 2), z];
    }
    const joins = last(point, along);
    const [x, , z] = blended(to, joins, smooth(clamp01(comes / 0.9)));
    return [x, lerp(to[1], joins[1], smooth(ramp(comes, 0.5, 1))), z];
  };
}

/** It at second `now` of the night `followed` tells, `t` seconds into its climb, which before dawn runs back to none: two legs first, and every other line after the one it hangs on. */
export function climbing(
  t: number,
  now: number,
  creature: Creature,
  wayOut: WayOut,
  followed: Followed,
): Being {
  const { lines, leaves } = creature;
  const { spot } = wayOut;
  const posture = followed.postureAt(now);
  const stands = placedAs(posture.held);
  const paper: Placing = ([out, up, right]) =>
    offSheet(spot, [
      JUST_OFF + out * ON_PAPER * FLAT,
      spot.hungAt + (up - MIDDLE_UP) * ON_PAPER,
      (right - MIDDLE_RIGHT) * ON_PAPER,
    ]);
  const leavesAt = (part: string): number => {
    const at = leaves[LINE_OF.get(part) ?? part];
    if (at === undefined) throw new Error(`No line to climb out of: ${part}`);
    return at;
  };
  /** Out of the paper at second `at`, and on its way to where `to` has it. */
  const leaving =
    (at: number, { unwinds, wafts, bows }: Leaving, to: Placing): Placing =>
    (point, along) => {
      const since = at + along * unwinds;
      const share = smoothstep(since, since + wafts, t);
      const [u, up, v] = blended(paper(point, along), to(point, along), share);
      return [u, up + bows * 4 * share * (1 - share), v];
    };
  /** The eye too big for its frame goes on through that, and is drawn up again. */
  const fallenThrough: Placing = (point) => {
    const { from, to, by } = FALLS_THROUGH;
    const low: Vec3 = [0, -by * amid(t, from, to, 0.45), 0];
    return plus(stands(point), low);
  };
  const placeOf = (part: string): Placing | null => {
    const at = leavesAt(part);
    if (t < at) return null;
    if (isHair(part)) {
      const last = hairAt(followed, part, now);
      return part === STRAIGHT_HAIR
        ? falling(t, at, creature, wayOut, paper, last)
        : leaving(at, HOPPING, last);
    }
    const to = part === 'left-eye' ? fallenThrough : stands;
    return leaving(at, LEAVING.get(part) ?? FRAIL, to);
  };

  const sheetFaces: Vec3 = [
    Math.cos(facingYaw(spot)),
    0,
    Math.sin(facingYaw(spot)),
  ];
  const legOut = (name: string, which: 0 | 1): Leg[] => {
    const at = leavesAt(name);
    const drawn = partsOf(lines).legs[which];
    const [top, toe] = [drawn[0], drawn.at(-1)];
    if (t < at || top === undefined || toe === undefined) return [];
    const { hip, foot } = legAlone(posture, t, which);
    const down = smoothstep(at, at + REACHES, t);
    const freed = smoothstep(LETS_GO.from, LETS_GO.to, t);
    return [
      {
        which,
        hip: blended(paper(offPaper(top, 0), 0), hip, freed),
        sole: blended(paper(offPaper(toe, 0), 0), foot, down),
        forwards: freed < 1 ? sheetFaces : facesOf(posture),
        scale: lerp(ON_PAPER / PER_UNIT, 1, down),
      },
    ];
  };
  return {
    posture,
    placeOf,
    legs: [...legOut('left-leg', 0), ...legOut('right-leg', 1)],
  };
}
