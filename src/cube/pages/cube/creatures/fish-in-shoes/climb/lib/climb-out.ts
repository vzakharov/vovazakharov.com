import { lerp, ramp, smoothstep } from '@/scene/shared/lib/ease';

import { blended } from '@/cube/entities/world';
import type { Creature } from '@/cube/features/creatures';
import type { PinSpot } from '@/cube/features/decor';
import { heading } from '@/cube/features/happenings';

import { facingYaw } from '../../../roam';
import { PAPER_PIXEL } from '../../../scene';
import { fishAs, type Gone, trudging } from '../../acts';
import {
  bodyPlacing,
  FISH_PER_UNIT,
  type Foot,
  type Gesture,
  gestured,
  HIPS_HIGH,
  type Leg,
  type Limb,
  MOUTH_CORNER,
  type Placing,
  type Stance,
  STANCE_DRAWN,
  swayed,
  upAndBack,
} from '../../figure';
import { LEAVES_STALL } from './gone';
import {
  asOnSheet,
  type Halfway,
  type Hangs,
  hungBody,
  limbTo,
  OFF_PAPER,
  type Shod,
  shodAt,
  shodBetween,
  shodOnSheet,
} from './on-sheet';

/** The line of the drawing each part of it goes by. */
const LINES = {
  front: 'front-leg',
  back: 'back-leg',
  crown: 'fin',
  body: 'outline',
} as const;

/** The second of its climb at which each part of it is off the sheet, which is also how long before its end that is back on. */
export function leaving({
  leaves,
}: Creature): Record<keyof typeof LINES, number> {
  const at = (part: keyof typeof LINES): number => {
    const second = leaves[LINES[part]];
    if (second === undefined) throw new Error(`No line for its ${part}`);
    return second;
  };
  return {
    front: at('front'),
    back: at('back'),
    crown: at('crown'),
    body: at('body'),
  };
}

/** Seconds a shoe takes to bulge out of the paper, from there to the floor, and altogether. */
const BULGES = 1.3;
const DROPS = 1.1;
export const SHOE_LANDS = BULGES + DROPS;

/** When its shoes tread on the spot with nobody over them, when it tugs at its own tail, and when that comes off the sheet. */
const TREADS = { from: 9.9, to: 13.7, every: 0.95 };
export const TAIL_TUGS = [21.4, 23.2, 24.9] as const;
export const FREE = 26.5;
/** When it blows itself up to its size, and when it lets itself down on its legs. */
const SWELLS = { from: 28.6, to: 32.8 };
const SETTLES = { from: 32.6, to: 35.6 };

/** How high it hangs on its long legs as it gets its size, in room sides. */
const DANGLES = 0.262;

/** How far along it the paper still holds it, 0 at its waist and 1 from there back. */
const HELD = { from: 318, to: 400 };

const STARTLED: Gesture = { eyes: [1.25, 0, 0], mouth: [0, 1, 1] };
const STRAINING: Gesture = { eyes: [0.1, 0, 0], mouth: [0, 0.35, 0.3] };
const GULPING: Gesture = { mouth: [0, 0.8, 1], eyes: [1.05, 0, 0.4] };

/** A shoe `t` seconds into the climb, which `lands` on the floor under it. */
function shodBy(
  spot: PinSpot,
  leg: Leg,
  leaves: number,
  lands: Foot,
  t: number,
): Shod {
  const paper = shodOnSheet(spot, leg);
  const into = t - leaves;
  const bulged = smoothstep(0, BULGES, into);
  const falls = ramp(into, BULGES, SHOE_LANDS);
  const sags = 0.05 * bulged * (1 - falls);
  return shodBetween(paper, shodAt(lands), {
    goes: 0.1 * bulged + 0.9 * smoothstep(0, 1, falls),
    drops: sags + falls ** 2 * (1 - sags),
    grows: 0.4 * bulged + 0.6 * falls,
  });
}

/** How hard it tugs, 0 to 1, each time harder. */
const tuggingAt = (t: number): number =>
  TAIL_TUGS.reduce(
    (sum, at, nth) =>
      sum + (0.6 + 0.2 * nth) * upAndBack(t, at, at + 1.15, 0.45),
    upAndBack(t, FREE - 0.5, FREE + 0.3, 0.4),
  );

/** Where it hangs `t` seconds into the climb. */
function hangs(spot: PinSpot, t: number, body: number): Hangs {
  const paper = asOnSheet(spot);
  const tug = tuggingAt(t) * (1 - ramp(t, FREE, FREE + 0.1));
  const off = smoothstep(FREE - 0.1, FREE + 2.2, t);
  const out = smoothstep(SWELLS.from - 0.6, SWELLS.to, t);
  const swells = lerp(
    0.3 * smoothstep(body + 1.5, FREE, t),
    1,
    smoothstep(SWELLS.from, SWELLS.to, t),
  );
  const wobbles =
    upAndBack(t, SWELLS.from, SWELLS.to + 0.6, 0.8) * Math.sin(7 * t);
  const settles = smoothstep(SETTLES.from, SETTLES.to, t);
  const stands = HIPS_HIGH * FISH_PER_UNIT;
  const sways = upAndBack(t, FREE, FREE + 4, 0.3) * Math.sin(3.4 * (t - FREE));
  return {
    out: lerp(OFF_PAPER.out + 0.017 * tug + 0.06 * off, 0.238, out),
    high: lerp(lerp(paper.high, DANGLES, out), stands, settles),
    aside: lerp(paper.aside, 0, out) + 0.012 * sways,
    turned: lerp(
      paper.turned - 0.75 * tug,
      0.25 * sways,
      smoothstep(FREE - 0.1, FREE + 3.4, t),
    ),
    perUnit:
      PAPER_PIXEL *
      (FISH_PER_UNIT / PAPER_PIXEL) ** swells *
      (1 + 0.05 * wobbles),
    thickness: lerp(paper.thickness, 1, smoothstep(body, body + 2.2, t)),
  };
}

/** How it holds itself `t` seconds into the climb, laid over `stood`, which is how it stands at the end of it. */
function posed(stood: Stance, t: number): Stance {
  const tug = tuggingAt(t);
  const thrash =
    upAndBack(t, FREE, FREE + 3.2, 0.15) * (1 - ramp(t, FREE, FREE + 3.2));
  const looks = upAndBack(t, 19, 20, 0.35) - upAndBack(t, 20.1, 21.3, 0.35);
  const blinks =
    upAndBack(t, 18.5, 18.9, 0.16) + upAndBack(t, 30.3, 30.7, 0.16);
  const gulps = upAndBack(t, 28, 33.4, 0.8) * (0.55 + 0.45 * Math.sin(5 * t));
  return swayed(
    gestured(
      STANCE_DRAWN,
      [tug, STRAINING],
      [upAndBack(t, FREE, FREE + 1.5, 0.2), STARTLED],
      [gulps, GULPING],
      [smoothstep(SETTLES.from, LEAVES_STALL, t), stood],
    ),
    {
      eyes: [-0.9 * blinks, 0.9 * looks, 0],
      // Its tail is kept over the pan for as long as it is before that.
      spine: [-0.35 * tug, 0, 0.5 * upAndBack(t, 31, 38.4, 2)],
      swims: [0.9 * thrash + 0.12 * tug, 0, 0],
      lean: [0, 0.1 * tug * Math.sin(19 * t), 0],
    },
  );
}

/** Where its shoes stand as they tread on the spot, with nobody over them yet. */
function treading(foot: Foot, leg: Leg, t: number): Foot {
  const { from, to, every } = TREADS;
  const beat = Math.sin((Math.PI * (t - from)) / every);
  const up =
    Math.max(0, leg === 'front' ? beat : -beat) * upAndBack(t, from, to, 0.3);
  const [u, , v] = foot.at;
  return { ...foot, at: [u, 0.02 * up, v], tips: 0.35 * up };
}

/** `t` seconds into its climb: first its shoes fall out of the sheet, full, on the ends of its legs; then its fin is up; and then the rest of it has to follow, its tail stuck the longest. */
export function climbingOut(
  spot: PinSpot,
  creature: Creature,
  gone: Gone,
  t: number,
): Halfway {
  const leaves = leaving(creature);
  const stood = trudging(gone, t);
  const stance = posed(stood.holds, t);
  if (t >= LEAVES_STALL) {
    const fish = fishAs({ ...stood, holds: stance });
    return { fish, mouth: bodyPlacing(stood.stands, stance)(MOUTH_CORNER) };
  }
  const phase = 11 * (t - FREE);
  const own = hangs(spot, t, leaves.body);
  const loose = hungBody(spot, own, stance, phase);
  const paper = hungBody(spot, asOnSheet(spot), STANCE_DRAWN, 0);
  const holds = 1 - ramp(t, FREE, FREE + 0.16);
  const body: Placing = (point) => {
    const held = holds * smoothstep(HELD.from, HELD.to, point[0]);
    return held === 0
      ? loose(point)
      : blended(loose(point), paper(point), held);
  };
  const popped =
    smoothstep(leaves.crown, leaves.crown + 0.5, t) *
    (1 - smoothstep(leaves.body, leaves.body + 2, t));
  const shivers = popped * Math.sin(23 * t);
  const crown = hungBody(
    spot,
    {
      ...own,
      out: own.out + 0.004 * popped,
      high: own.high + 0.002 * popped,
      thickness: lerp(own.thickness, 1, popped),
    },
    swayed(stance, { swims: [0, 0, 1.1 * shivers] }),
    phase,
  );
  const isBodyOut = t >= leaves.body;
  const limb = (leg: Leg): Limb | null => {
    const into = t - leaves[leg];
    if (into < 0) return null;
    const lands = stood.feet[leg];
    const landed = into - SHOE_LANDS;
    const shod =
      landed < 0
        ? shodBy(spot, leg, leaves[leg], lands, t)
        : shodAt(treading(lands, leg, t));
    const sloshes =
      0.45 * Math.sin(10 * into) * Math.exp(-1.1 * Math.max(0, landed));
    return limbTo(
      leg,
      isBodyOut ? body : paper,
      own.perUnit,
      shod,
      { ...stood.shoes[leg], sloshes },
      heading(facingYaw(spot))([
        stood.knees * FISH_PER_UNIT * smoothstep(SETTLES.from, SETTLES.to, t),
        0,
        0,
      ]),
    );
  };
  return {
    fish: {
      holds: stance,
      body: isBodyOut ? body : null,
      crown: t < leaves.crown ? null : popped > 0 ? crown : body,
      limbs: { front: limb('front'), back: limb('back') },
    },
    mouth: body(MOUTH_CORNER),
  };
}
