import type { WallKind } from '../../floor';
import type { Cell, Room } from '../../room';
import { type Facing, fromOtherSide, roomBeyond } from '../../wall';

/** A step through a wall into the room beyond it, `hasLeaf` where a leaf opens on the way. */
export type Passing = Facing & { hasLeaf: boolean };

export const passingBy = ({
  n,
  x,
  y,
  isEast,
  toward,
  kind,
}: Facing & { kind: WallKind }): Passing => ({
  n,
  x,
  y,
  isEast,
  toward,
  hasLeaf: kind === 'door',
});

/** The room `passing` is gone through from. */
export const roomBefore = (passing: Facing): Room =>
  roomBeyond(fromOtherSide(passing));

/** Room sides between two rooms, east and south added up. */
export const sidesBetween = (a: Cell, b: Cell): number =>
  Math.abs(Number(a.x - b.x)) + Math.abs(Number(a.y - b.y));
