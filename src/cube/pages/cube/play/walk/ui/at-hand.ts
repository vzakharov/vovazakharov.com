import { isAcross } from '@/cube/entities/world';
import {
  type Aim,
  aimFor,
  type Around,
  type Holed,
  isStanding,
  NONE_AROUND,
  plantedWalls,
  type Player,
} from '@/cube/features/player';

import type { WithArcade } from '../../../arcade';
import type { Known } from '../../../room';
import type { Clocked } from '../../../scene';
import type { worldHand } from '../../hand';
import type { WithPhone } from '../../hearing';
import { signFrom } from '../../reach';

const { isDoor, slants } = plantedWalls;

type AtHandOptions = WithArcade &
  WithPhone & {
    hand: ReturnType<typeof worldHand>;
    /** Whether the player is on a train, where nothing of the rooms it goes through is at hand. */
    isRiding: () => boolean;
  };

/** What there is for a player's hand to go to from where they stand, and which of it the hand answers. */
export function atHand(
  { hand, phone, arcade, isRiding }: AtHandOptions,
  now: Clocked['now'],
) {
  /** What the room of `whose` offers the hand besides its pill and doors. */
  const aroundAt = (whose: Player, known: Known): Around =>
    isRiding()
      ? NONE_AROUND
      : {
          ...(isAcross(slants, whose.pose)
            ? NONE_AROUND
            : {
                ...hand.around(whose, known, now() / 1000),
                phone: phone.ringing(whose.pose, now()),
              }),
          sign: signFrom(whose.pose, known),
        };
  /** Whether `whose` hands could take a machine's stick: empty, and at nothing else. */
  const isFree = (whose: Player, aim: Aim | null): boolean =>
    aim === null &&
    !isRiding() &&
    !isAcross(slants, whose.pose) &&
    phone.offHook() === null &&
    isStanding(whose) &&
    whose.match === null &&
    whose.found === null;
  /** What the hand of `whose` answers of `here`'s shelf, `around` and the doors: nothing while it has a phone, no sign where it would rather play. */
  const aimAt = (
    whose: Player,
    here: Holed | null,
    around: Around,
  ): Aim | null => {
    if (phone.offHook() !== null || isRiding()) return null;
    const shelf = here?.shelf ?? null;
    const aim = aimFor(whose, { ...around, shelf, isDoor });
    const isPlay =
      aim?.at === 'sign' &&
      isFree(whose, null) &&
      arcade.offers(whose.pose, around.sign?.at) !== null;
    return isPlay ? null : aim;
  };
  return { aroundAt, isFree, aimAt };
}
