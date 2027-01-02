import type { InRoom } from '@/cube/entities/world';
import type { Measured } from '@/cube/features/decor';

import { movedBy } from '../../../roam';
import { type Footing, HER_STRIDE, type Side } from '../../figure';

/** The way her head looks, which is hardly ever the way she faces. */
export type Looking = { headYaw: number };

/** How she stands. */
export type Stance = Footing & Looking;

/** What she stands before, or for, and how. */
export type Standing = { stands: Stance };

/** Where her ankles are. */
export type Feet = Readonly<Record<Side, InRoom>>;

export const otherOf = (side: Side): Side =>
  side === 'left' ? 'right' : 'left';

/** What is added to the way from one foot to `side`'s for the way she faces. */
const SQUARE: Readonly<Record<Side, number>> = {
  left: -Math.PI / 2,
  right: Math.PI / 2,
};

/** The way she faces with `side`'s foot `way` from her other one. */
export const facedWith = (side: Side, way: number): number =>
  way + SQUARE[side];

export const feetUnder = (mark: Footing): Feet => ({
  left: movedBy(mark, HER_STRIDE / 2, mark.yaw - SQUARE.left),
  right: movedBy(mark, HER_STRIDE / 2, mark.yaw - SQUARE.right),
});

/** How much room she wants about her to stand somewhere, how far off either side each of her feet is, and how much one wants. */
const ROOMY = 0.098;
const FOOT_OFF = 0.095;
const FOOT_ROOM = 0.045;

/** How far in from the sides of its room somewhere is to be for both her feet to be in there, whichever way she faces. */
const WITHIN = 0.12;

/** Whether all of her is in a room as she stands there. */
export const isAllInRoom = ({ u, v }: InRoom): boolean =>
  Math.min(u, v, 1 - u, 1 - v) > WITHIN;

/** How much less room there is for her to stand so than she wants: 0 where there is enough, and the farther below it the less there is. */
export const shortOf = (floor: Measured, at: Footing): number =>
  Math.min(
    0,
    floor.clearAt(at) - ROOMY,
    ...[-FOOT_OFF, FOOT_OFF].map(
      (off) =>
        floor.clearAt(movedBy(at, off, at.yaw + Math.PI / 2)) - FOOT_ROOM,
    ),
  );
