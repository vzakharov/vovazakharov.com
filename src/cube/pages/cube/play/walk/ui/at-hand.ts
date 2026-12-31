import { keeping } from '@/cube/shared/keeping';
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
import { type Bubble, bubbleSeen } from '../../../others';
import type { Known } from '../../../room';
import type { Clocked } from '../../../scene';
import type { worldHand } from '../../hand';
import { signFrom, type Way } from '../../reach';
import type { WithPhone } from './telephone';

const { isDoor, slants } = plantedWalls;

type AtHandOptions = WithArcade &
  WithPhone & {
    hand: ReturnType<typeof worldHand>;
    /** The bubbles that are up about the eye. */
    bubbles: () => readonly Bubble[];
  };

/** What there is for a player's hand to go to from where they stand, and which of it the hand answers. */
export function atHand(
  { hand, phone, arcade, bubbles }: AtHandOptions,
  now: Clocked['now'],
) {
  /** What the room of `whose` offers the hand besides its pill and doors. */
  const aroundAt = (whose: Player, known: Known): Around => ({
    ...(isAcross(slants, whose.pose)
      ? NONE_AROUND
      : {
          ...hand.around(whose, known, now() / 1000),
          phone: phone.ringing(whose.pose, now()),
        }),
    sign: signFrom(whose.pose, known),
  });
  /** Whether `whose` hands could take a machine's stick: empty, and at nothing else. */
  const isFree = (whose: Player, aim: Aim | null): boolean =>
    aim === null &&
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
    if (phone.offHook() !== null) return null;
    const shelf = here?.shelf ?? null;
    const aim = aimFor(whose, { ...around, shelf, isDoor });
    const isPlay =
      aim?.at === 'sign' &&
      isFree(whose, null) &&
      arcade.offers(whose.pose, around.sign?.at) !== null;
    return isPlay ? null : aim;
  };
  /** What a machine is to `whose` hands, where they could take its stick. */
  const playFor = (whose: Player, aim: Aim | null) =>
    isFree(whose, aim) ? arcade.offers(whose.pose) : null;
  /** The bubble `whose` eye is on, the hand having nothing else to answer. */
  const bubbleFor = (whose: Player, aim: Aim | null): Bubble | null =>
    aim === null &&
    isStanding(whose) &&
    phone.offHook() === null &&
    playFor(whose, aim) === null
      ? bubbleSeen(whose.pose, bubbles())
      : null;
  /** What a press of `whose` hand does, past what it takes or opens. */
  const wayOf = (whose: Player, aim: Aim | null): Way | null => {
    const way = phone.way(aim) ?? playFor(whose, aim);
    if (way !== null) return way;
    const bubble = bubbleFor(whose, aim);
    if (bubble === null) return null;
    return keeping.hears(bubble.badge) ? 'mute' : 'hear';
  };
  /** Turns the voice `whose` eye is on, as `bubbleFor` has it, on or off; answers whether there was one. */
  const turnVoice = (whose: Player, aim: Aim | null): boolean => {
    const bubble = bubbleFor(whose, aim);
    if (bubble === null) return false;
    keeping.hear(bubble.badge, !keeping.hears(bubble.badge));
    return true;
  };
  return { aroundAt, isFree, aimAt, bubbleFor, wayOf, turnVoice };
}
