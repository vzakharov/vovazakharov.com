import { pick } from '@/kernel/shared/lib/collections';

import { SLOT } from '../../colour';
import type { Growth, Plan } from '../model/growth';
import { area, box, keeled, limb, oval, type Part } from '../model/parts';
import { THINGS } from './things';

const { shade, light, second, deep } = SLOT;

/** Four wheels, and what is between them, seen from above and pointing right. */
const kart = ({ among, share, strides }: Growth): Part[] => {
  const [front, back] = [0.42 + share('front') * 0.16, -0.62];
  const broad = 0.26 + share('broad') * 0.12;
  const tread = strides % 2 === 0 ? 0.08 : -0.08;
  const hull = among('hull', [
    // A nose between open wheels.
    [
      area([
        0.96,
        0,
        0.5,
        -broad * 0.7,
        -0.86,
        -broad,
        -0.86,
        broad,
        0.5,
        broad * 0.7,
      ]),
    ],
    // A blunt one, with a wing before it.
    [box(0.82, 0, 0.12, 0.56, second), box(-0.05, 0, 0.82, broad)],
    // A round one, over its wheels.
    [oval(0, 0, 0.92, broad + 0.22), oval(-0.1, 0, 0.5, broad, second)],
  ]);
  return [
    ...keeled(
      (side) => box(front, side * 0.62, 0.22, 0.17, shade),
      (side) => box(back, side * 0.64, 0.25, 0.2, shade),
      (side) => box(front + tread, side * 0.62, 0.05, 0.17, light),
      (side) => box(back + tread, side * 0.64, 0.05, 0.2, light),
    ),
    limb([front, -0.5], [front, 0.5], 0.06, deep),
    limb([back, -0.5], [back, 0.5], 0.06, deep),
    ...hull,
  ];
};

/** A barrel that comes out of a round shield. */
const gun = ({ share }: Growth): Part[] => {
  const thick = 0.12 + share('thick') * 0.1;
  return [
    limb([0, 0], [0.92, 0], thick, second),
    box(0.86, 0, 0.1, thick + 0.08, deep),
    oval(-0.14, 0, 0.66),
    oval(-0.14, 0, 0.46, 0.46, shade),
  ];
};

/** What somebody sits in whose own picture would not tell which way they are turned: all of them turn. */
export const MOUNTS = {
  ...pick(THINGS, 'craft'),
  kart: { facing: 'round', grow: kart },
  gun: { facing: 'round', grow: gun },
} satisfies Record<string, Plan>;
export type Mount = keyof typeof MOUNTS;
