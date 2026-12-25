import { pick } from '@/kernel/shared/lib/collections';

import type { Asked, Denial, Drawing } from '@/cube/shared/backend-protocol';
import {
  type Held,
  pocketed,
  priceOf,
  purchaseOf,
  purchaseOfPen,
  type Purse,
  roomKey,
  type Takeable,
} from '@/cube/entities/world';
import { askedOf, type Player, type Pressed } from '@/cube/features/player';

import type { Drawable, Tag, Tagged } from './matches-prompt';

/** What a press would take or pin, or a match set alight, and why it would not, if anything stands in its way. */
export type Offered = Tagged & {
  why: Extract<
    Denial,
    'short' | 'no-box' | 'full' | 'has-sheet' | 'no-sheet'
  > | null;
};

/** What a press at `find` would take for a player with `purse`; `priced` is an offer of what a tag says, if they can pay it. */
function takenFrom(
  find: Takeable,
  purse: Purse | null,
  priced: (tag: Tag) => Offered,
): Offered {
  if (find.as === 'haunted-sheet') {
    const tag: Tag = {
      on: 'haunted-sheet',
      price: priceOf('haunted-sheet', find.room.n),
    };
    const isHeld = purse !== null && purse.sheet !== null;
    return isHeld ? { tag, why: 'has-sheet' } : priced(tag);
  }
  if (find.as === 'pen') {
    const on = find.isWelcome === true ? 'first-pen' : find.kind;
    return priced({ on, price: priceOf(...purchaseOfPen(find)) });
  }
  const tagged = (count: number): Tag => ({
    on:
      find.isWelcome === true
        ? 'welcome'
        : find.as === 'matchbox'
          ? 'matchbox'
          : 'match',
    price: priceOf(...purchaseOf(find, count)),
  });
  const got = purse === null ? null : pocketed(purse.matchboxes, find);
  return typeof got === 'string'
    ? { tag: tagged(find.matches), why: got }
    : priced(tagged(got?.gained ?? find.matches));
}

/** What `player`'s hands, `at` what they are, are offered by the world, null where they ask nothing of it. */
export function offeredTo(
  { pose: { n } }: Player,
  { aim, target }: Pressed,
  purse: Purse | null,
): Offered | null {
  const priced = (tag: Tag): Offered => {
    const isShort = purse !== null && purse.balance < tag.price;
    return { tag, why: isShort ? 'short' : null };
  };
  if (target !== null)
    return priced({ on: 'arson', price: priceOf('mannequin', n) });
  if (aim?.at === 'pin') {
    const tag: Tag = { on: 'pin', price: priceOf('drawing', n) };
    const isBare = purse !== null && purse.sheet === null;
    return isBare ? { tag, why: 'no-sheet' } : priced(tag);
  }
  return aim?.at === 'find' ? takenFrom(aim.find, purse, priced) : null;
}

/** What taking `find` asks of the world. */
const takingOf = ({ as, room }: Takeable): Asked =>
  as === 'pen' || as === 'haunted-sheet'
    ? { do: 'pick', what: as, room: roomKey(room) }
    : { do: 'take', room: roomKey(room) };

/**
 * What `player` waits to be told of, as it is asked of the world, `drawn` being
 * what is on their sheet; null where it waits for nothing.
 */
export function askedBy(player: Player, drawn: () => Drawing): Asked | null {
  const { pose, match, found } = player;
  const does = askedOf(player);
  if (does === null) return null;
  if (does === 'take' && found !== null) return takingOf(found.find);
  if (does === 'pin') {
    return { do: 'pin', room: roomKey(pose), strokes: drawn() };
  }
  if (match === null) {
    throw new Error('A mannequin is lit with no match in the hand');
  }
  return { do: 'light', room: roomKey(pose), ...pick(match, 'box') };
}

/** What whoever has just picked `find` up, and has `held`, is to do next, null where it is nothing to draw with. */
export const nextOf = (
  { as }: Takeable,
  { sheet, pens }: Held,
): Drawable | null =>
  as !== 'pen' && as !== 'haunted-sheet'
    ? null
    : sheet === null
      ? 'needs-sheet'
      : pens.length === 0
        ? 'needs-pen'
        : 'draw';
