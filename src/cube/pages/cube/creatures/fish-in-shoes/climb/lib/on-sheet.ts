import { pick } from '@/kernel/shared/lib/collections';

import { lerp } from '@/scene/shared/lib/ease';

import { blended, type Vec3 } from '@/cube/entities/world';
import type { PinSpot } from '@/cube/features/decor';

import { facingYaw } from '../../../roam';
import { JUST_OFF, offSheet, PAPER_PIXEL } from '../../../scene';
import type { Being } from '../../acts';
import {
  bodyPlacing,
  type Fish,
  FISH_PER_UNIT,
  type Foot,
  footPlacing,
  GROUND,
  HIPS_HIGH,
  type Leg,
  LEGS_ROOT,
  type Limb,
  type Placing,
  rootOf,
  SHOES,
  type Stance,
  type WithPerUnit,
} from '../../figure';

/** The middle of the sheet, in its own units. */
const MIDDLE = { right: 560, down: 800 };

/** How far off its wall what has just left the paper is, and how much of its depth it has. */
export const OFF_PAPER = { out: JUST_OFF, thickness: 0.08 };

/** Where of the sheet something drawn so far right and so far down is, before the wall: how high, and how far to the right of whoever comes out. */
const onPaper = ({ hungAt }: PinSpot, right: number, down: number) =>
  [
    hungAt + (MIDDLE.down - down) * PAPER_PIXEL,
    (MIDDLE.right - right) * PAPER_PIXEL,
  ] as const;

/** `place` with only so much of the depth of what is placed. */
const pressed =
  (place: Placing, deep: number): Placing =>
  ([right, down, aside]) =>
    place([right, down, aside * deep]);

/** What is on its way off the paper: how big a unit of it is, and how much of its depth it has. */
type Swelling = WithPerUnit & { thickness: number };

/** How it hangs before its sheet: how far out of the wall its hips are, how high, how far to its right, and which way it looks from the way out. */
export type Hangs = Swelling &
  Record<'out' | 'high' | 'aside' | 'turned', number>;

/** As it is on the sheet, its left side to whoever looks at that. */
export function asOnSheet(spot: PinSpot): Hangs {
  const [high, aside] = onPaper(spot, LEGS_ROOT[0], LEGS_ROOT[1]);
  return {
    ...OFF_PAPER,
    high,
    aside,
    turned: Math.PI / 2,
    perUnit: PAPER_PIXEL,
  };
}

/** Its body as it hangs there. */
export const hungBody = (
  spot: PinSpot,
  { out, high, aside, turned, perUnit: size, thickness: deep }: Hangs,
  stance: Stance,
  phase: number,
): Placing =>
  pressed(
    bodyPlacing(
      {
        at: offSheet(spot, [out, high - HIPS_HIGH * size, aside]),
        yaw: facingYaw(spot) + turned,
        perUnit: size,
      },
      stance,
      phase,
    ),
    deep,
  );

/** A shoe of it on the way between the sheet and the floor. */
export type Shod = Swelling & { foot: Foot };

/** A shoe as it is on the sheet. */
export function shodOnSheet(spot: PinSpot, leg: Leg): Shod {
  const { ankle, tipped } = SHOES[leg];
  const [high, aside] = onPaper(spot, ankle, GROUND);
  return {
    foot: {
      at: offSheet(spot, [OFF_PAPER.out, high, aside]),
      yaw: facingYaw(spot) + Math.PI / 2,
      tips: tipped,
      hangs: 0,
    },
    perUnit: PAPER_PIXEL,
    ...pick(OFF_PAPER, 'thickness'),
  };
}

type ShodBetweenShare = Record<'goes' | 'drops' | 'grows', number>;

/** `share` of the way from the one to the other, each thing by its own. */
export function shodBetween(
  from: Shod,
  to: Shod,
  share: ShodBetweenShare,
): Shod {
  const { goes, drops, grows } = share;
  const [u, , v] = blended(from.foot.at, to.foot.at, goes);
  const high = lerp(from.foot.at[1], to.foot.at[1], drops);
  return {
    foot: {
      at: [u, high, v],
      yaw: lerp(from.foot.yaw, to.foot.yaw, goes),
      tips: lerp(from.foot.tips, to.foot.tips, goes),
      hangs: lerp(from.foot.hangs, to.foot.hangs, goes),
    },
    perUnit: from.perUnit * (to.perUnit / from.perUnit) ** grows,
    thickness: lerp(from.thickness, to.thickness, Math.min(1, 2 * goes)),
  };
}

/** A shoe with a foot in it that stands somewhere in the room. */
export const shodAt = (foot: Foot): Shod => ({
  foot,
  perUnit: FISH_PER_UNIT,
  thickness: 1,
});

/** A leg between a `body` and its shoe, either of them as big as it is by now. */
export function limbTo(
  leg: Leg,
  body: Placing,
  size: number,
  shod: Shod,
  shoe: Being['shoes'][Leg],
  knee: Vec3 = [0, 0, 0],
): Limb {
  const foot = pressed(
    footPlacing(leg, shod.foot, shod.perUnit),
    shod.thickness,
  );
  const { pulls: _, ...kept } = shoe;
  return {
    belly: body(rootOf(leg)),
    knee,
    foot,
    toes: null,
    shoe: { ...kept, pulled: null },
    shoeAt: foot,
    ...pick(shod, 'perUnit'),
    thins: Math.min(1, size / shod.perUnit),
  };
}

/** It on its way out of the sheet or back, and what of it is heard from where. */
export type Halfway = { fish: Fish; mouth: Vec3 };
