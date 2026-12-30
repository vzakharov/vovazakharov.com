import type { Pose, Signed, SignKind } from '@/cube/entities/world';
import type { Aim } from '@/cube/features/player';

/**
 * What the page hears of the hand's reach: `open` a press on a sign in it, and
 * `setFloor` null out of doors, where no floor is underfoot.
 */
export type ReachHooks = {
  setFloor: (n: number | null) => void;
  setInReach: (kind: SignKind | null) => void;
  setDoor: (faced: boolean) => void;
  open: (offer: Signed) => void;
};

/** What a walk shows of the hand's reach, and opens on a press. */
export type Reaching = {
  /**
   * Shows the hint for `aim`, what the hand at `pose` answers, where that is a
   * door or the sign of the room underfoot, `signed`; the pill's is
   * `setPill`'s.
   */
  reach: (pose: Pose, signed: Signed | null, aim: Aim | null) => void;
  /** Shows no hint at all, for an eye out of doors. */
  unreach: () => void;
  /** Opens the offer of a room by its sign. */
  offer: (signed: Signed) => void;
};

/** A walk's reach as the page shows it, an offer opened with `freePointer`. */
export const reaching = (
  { setFloor, setInReach, setDoor, open }: ReachHooks,
  freePointer: () => void,
): Reaching => ({
  reach: (pose, signed, aim) => {
    setFloor(pose.n);
    setInReach(aim?.at === 'sign' ? (signed?.sign.kind ?? null) : null);
    setDoor(aim?.at === 'door');
  },
  unreach: () => {
    setFloor(null);
    setInReach(null);
    setDoor(false);
  },
  offer: (signed) => {
    open(signed);
    freePointer();
  },
});
