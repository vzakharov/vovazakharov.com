import type { Pose, Room, Sign, Signed, SignKind } from '@/cube/entities/world';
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
   * door or the room's `sign`; the pill's is `setPill`'s.
   */
  reach: (pose: Pose, sign: Sign | null, aim: Aim | null) => void;
  /** Shows no hint at all, for an eye out of doors. */
  unreach: () => void;
  /** Opens the offer of `sign`, the sign of the room at `pose`. */
  offer: (pose: Pose, sign: Sign) => void;
};

/** A walk's reach as the page shows it, an offer opened with `freePointer`. */
export const reaching = (
  { setFloor, setInReach, setDoor, open }: ReachHooks,
  freePointer: () => void,
): Reaching => ({
  reach: (pose, sign, aim) => {
    setFloor(pose.n);
    setInReach(aim?.at === 'sign' && sign !== null ? sign.kind : null);
    setDoor(aim?.at === 'door');
  },
  unreach: () => {
    setFloor(null);
    setInReach(null);
    setDoor(false);
  },
  offer: ({ n, x, y }, sign) => {
    const room: Room = { n, x, y };
    open({ room, sign });
    freePointer();
  },
});
