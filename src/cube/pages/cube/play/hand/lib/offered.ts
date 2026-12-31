import { pick } from '@/kernel/shared/lib/collections';

import {
  type Asked,
  type CarriedSheet,
  type Denial,
  PIN_LICENCE,
} from '@/cube/shared/backend-protocol';
import type { Held, Purse } from '@/cube/entities/ledger';
import {
  pocketed,
  priceOf,
  purchaseOf,
  purchaseOfPen,
  roomKey,
  type Takeable,
} from '@/cube/entities/world';
import { pinPriceOf } from '@/cube/features/cubons';
import type { WorldLink } from '@/cube/features/link';
import {
  askedOf,
  isReady,
  type Player,
  type Pressed,
} from '@/cube/features/player';

import type { Charge, Drawable, Tag, Tagged } from '../../../matches';
import { taxToo } from '../../../sale/index.node-safe';
import type { Hanging, Put } from '../../sheets/index.node-safe';

/** What a press would take or pin, or a match set alight, and why it would not, if anything stands in its way. */
export type Offered = Tagged & {
  why: Extract<
    Denial,
    'short' | 'no-box' | 'full' | 'no-sheet' | 'too-high'
  > | null;
};

/** `taxToo` of a press costing `price`, for the player `link` tells of. */
const taxWith = ({ owed, purse }: WorldLink, price: number): number | null =>
  taxToo(owed(), purse()?.balance ?? null, price);

/** An offer the world would turn down, which takes no tax either. */
const refused = (charge: Charge, why: Offered['why']): Offered => ({
  tag: { ...charge, tax: null },
  why,
});

/** What a press at `find` would take for a player with `purse`; `priced` is an offer of a charge, if they can pay it. */
function takenFrom(
  find: Takeable,
  purse: Purse | null,
  priced: (charge: Charge) => Offered,
): Offered {
  if (find.as === 'haunted-sheet') {
    const on = find.as;
    return priced({ on, price: priceOf(on, find.room.n) });
  }
  if (find.as === 'pen') {
    const on = find.isWelcome === true ? 'first-pen' : find.kind;
    return priced({ on, price: priceOf(...purchaseOfPen(find)) });
  }
  const charged = (count: number): Charge => ({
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
    ? refused(charged(find.matches), got)
    : priced(charged(got?.gained ?? find.matches));
}

/** What pinning `sheet` up on floor `n` would take, null being the sheet of a player with none; `priced` as in `takenFrom`. */
function pinnedBy(
  sheet: CarriedSheet | null,
  n: number,
  priced: (charge: Charge) => Offered,
): Offered {
  if (sheet?.cubon === undefined) {
    const charge: Charge = { on: 'pin', price: priceOf('drawing', n) };
    return sheet === null ? refused(charge, 'no-sheet') : priced(charge);
  }
  const price = pinPriceOf(sheet, n);
  return price === null
    ? refused({ on: 'cubon', price: 0 }, 'too-high')
    : priced({ on: 'cubon', price });
}

/**
 * What the world of `link` offers `player`'s hands, `at` what they are, null
 * where they ask nothing of it. `toPin` is the sheet a press at the place for a
 * drawing has out.
 */
export function offeredTo(
  link: WorldLink,
  { pose: { n } }: Player,
  { aim, target }: Pressed,
  toPin: Hanging['toPin'],
): Offered | null {
  const purse = link.purse();
  const priced = (
    charge: Charge,
    tax = taxWith(link, charge.price),
  ): Offered => {
    const isShort = purse !== null && purse.balance < charge.price + (tax ?? 0);
    return { tag: { ...charge, tax }, why: isShort ? 'short' : null };
  };
  if (target !== null) {
    // To strike the match takes the tax, so it goes before the fine.
    const tax = taxWith(link, 0);
    return priced({ on: 'arson', price: priceOf('mannequin', n) }, tax);
  }
  if (aim?.at === 'pin') {
    // With nobody signed in there is no purse to look for a sheet in.
    if (purse === null)
      return priced({ on: 'pin', price: priceOf('drawing', n) });
    return pinnedBy(toPin(n), n, priced);
  }
  return aim?.at === 'find' ? takenFrom(aim.find, purse, priced) : null;
}

/** The tag of a match `player` would strike, which there is only where that has them pay a tax. */
export function strikingTag(
  link: WorldLink,
  { act, match }: Player,
): Tag | null {
  if (act !== null || match === null || !isReady(match)) return null;
  const tax = taxWith(link, 0);
  return tax === null ? null : { on: 'strike', price: 0, tax };
}

/** What taking `find` asks of the world. */
const takingOf = ({ as, room }: Takeable): Asked =>
  as === 'pen' || as === 'haunted-sheet'
    ? { do: 'pick', what: as, room: roomKey(room) }
    : { do: 'take', room: roomKey(room) };

/**
 * What `player` waits to be told of, as it is asked of the world, `drawn` being
 * the sheet they pin up; null where it waits for nothing.
 */
export function askedBy(player: Player, drawn: () => Put): Asked | null {
  const { pose, match, found } = player;
  const does = askedOf(player);
  if (does === null) return null;
  if (does === 'take' && found !== null) return takingOf(found.find);
  if (does === 'pin') {
    // Agreed to before it goes to the wall: `PinConsent` asks, once or for every one.
    const licence = PIN_LICENCE;
    return { do: 'pin', room: roomKey(pose), licence, ...drawn() };
  }
  if (match === null) {
    throw new Error('A mannequin is lit with no match in the hand');
  }
  return { do: 'light', room: roomKey(pose), ...pick(match, 'box') };
}

/** What whoever has just picked `find` up, and has `held`, is to do next, null where it is nothing to draw with. */
export const nextOf = (
  { as }: Takeable,
  { sheets, pens }: Held,
): Drawable | null =>
  as !== 'pen' && as !== 'haunted-sheet'
    ? null
    : sheets.length === 0
      ? 'needs-sheet'
      : pens.length === 0
        ? 'needs-pen'
        : 'draw';
