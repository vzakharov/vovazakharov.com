import { lerp } from '@/scene/shared/lib/ease';

import {
  minus,
  plus,
  type Quad,
  type Room,
  times,
  type Vec3,
} from '@/cube/entities/world';

import { bodyOf, type Fin, finOf } from '../../body';
import { FISH_PENS, MARKER_HALF, type Placing, tube } from '../../drawing';
import { BOTH_LEGS, footOf, type Leg, type Shoe, shoeOf } from '../../shoe';
import { ankleDrawn, type WithPerUnit } from './placing';
import type { Posing, Stance } from './stance';

/** A leg and what is on the end of it, as they are in the room: as thick as it was drawn, by what a unit of the sheet is at its foot. */
export type Limb = WithPerUnit & {
  /** Where it comes out of the belly, and how far its knee is off the straight way from there to its ankle. */
  belly: Vec3;
  knee: Vec3;
  /** Where the drawing of its foot is, and how far its toes are spread where that is bare, null where it is in its shoe. */
  foot: Placing;
  toes: number | null;
  shoe: Shoe;
  /** Where the drawing of its shoe is: on the foot, or wherever it was left. */
  shoeAt: Placing;
  /** How much of what it is at its foot a unit of it is at the belly. */
  thins: number;
};

/** All of the fish there is to be seen: what is null is not out of the paper. */
export type Fish = Posing & {
  body: Placing | null;
  crown: Placing | null;
  limbs: Record<Leg, Limb | null>;
};

/** Into how many pieces a leg is bent. */
const BENDS = 9;

function legOf(room: Room, leg: Leg, limb: Limb): Quad[] {
  const {
    belly: root,
    knee,
    foot,
    toes,
    shoe,
    shoeAt: stands,
    perUnit: size,
    thins,
  } = limb;
  const ankle = foot(ankleDrawn(leg));
  const line = Array.from({ length: BENDS + 1 }, (_, at): Vec3 => {
    const share = at / BENDS;
    const bend = 4 * share * (1 - share);
    return plus(
      plus(root, times(minus(ankle, root), share)),
      times(knee, bend),
    );
  });
  // Told in the sheet's units for the pen that draws it, and put back.
  const small = line.map((point) => times(point, 1 / size));
  return [
    ...tube(
      room,
      small,
      {
        pen: FISH_PENS.blue,
        flats: 8,
        half: (at) => (MARKER_HALF - 0.5) * lerp(thins, 1, at / BENDS),
      },
      (point) => times(point, size),
    ),
    ...(toes === null ? [] : footOf(room, leg, toes, foot)),
    ...shoeOf(room, leg, shoe, stands),
  ];
}

const finIn = ({ swims: [, laid, swept] }: Stance): Fin => ({ laid, swept });

/** The fish as it is, each part of it that is out of the paper. */
export function fishOf(
  room: Room,
  { holds: stance, body, crown, limbs }: Fish,
): Quad[] {
  const [eyes, ahead, up] = stance.eyes;
  const [glad, gapes, flared] = stance.mouth;
  const face = { glad, gapes, flared, eyes, looks: [ahead, up] as const };
  return [
    ...(body === null ? [] : bodyOf(room, face, body)),
    ...(crown === null ? [] : finOf(room, finIn(stance), crown)),
    ...BOTH_LEGS.flatMap((leg) => {
      const limb = limbs[leg];
      return limb === null ? [] : legOf(room, leg, limb);
    }),
  ];
}
