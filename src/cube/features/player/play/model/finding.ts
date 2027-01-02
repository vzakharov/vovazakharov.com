import {
  type Cued,
  foundAfter,
  type Input,
  type Player,
  reachedFor,
  type WithFound,
} from '../../body';
import type { Aim } from './aim';

/**
 * Whether the hands of `player`, busy with a find, have a press to answer
 * instead: any that does something, `aim` being what the hand's answers.
 */
const isCalledAway = (
  { act, match }: Player,
  { fire, view, match: order }: Input,
  aim: Aim | null,
): boolean =>
  act !== null ||
  aim !== null ||
  ((fire || view) && match !== null) ||
  (order !== null && order !== 'denied');

/**
 * What the hands have by the end of a frame `dt` seconds long that made of
 * `player` one that has `acted`: a find they have just set out for, `aim`'s, or
 * what they had, unless they are called away from it. A sheet or a pen of the
 * player's own comes out only while the body stands, and a sheet stays out while
 * it is being pinned up.
 */
export function findingAfter(
  player: Player,
  acted: Player,
  input: Input,
  dt: number,
  aim: Aim | null,
): Cued & WithFound {
  const { act, found } = player;
  const isPinning =
    act?.act === 'pinning' || (act === null && acted.act?.act === 'pinning');
  if (isPinning) {
    const heard = { told: null, spread: null, penSeen: null, isPinning };
    return foundAfter(acted.found, heard, dt);
  }
  const isReaching = act === null && aim?.at === 'find';
  return foundAfter(
    isReaching
      ? reachedFor(aim.find)
      : isCalledAway(player, input, aim)
        ? null
        : found,
    {
      // What is told in the frame of the press is of another question.
      told: isReaching ? null : input.told,
      spread: act === null ? input.spread : null,
      penSeen: act === null ? input.penSeen : null,
      isPinning,
    },
    dt,
  );
}
