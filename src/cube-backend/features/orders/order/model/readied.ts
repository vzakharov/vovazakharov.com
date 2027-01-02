import type { Command } from '@/cube/shared/backend-protocol';
import { roomAt } from '@/cube/entities/world';

import { credited } from '@/cube-backend/entities/ledger';

import {
  claiming,
  following,
  hearing,
  marking,
  redeeming,
  sharing,
} from '../../cubons';
import { picking, pinning } from '../../drawings';
import { type Floor, levied, type Ready } from '../../floor';
import { buying, going } from '../../lots';
import { lighting, striking, taking } from '../../matches';
import { goingBack, stayed } from '../../taxes';
import { knowing, notifying, visiting } from '../../waking';

/** What a signed-in player tells the world to do, a hello aside. */
export type Order = Exclude<Command, { do: 'hello' }>;

/** An order that is about something in the rooms: any but to record a score. */
type Errand = Exclude<Order, { do: 'record' }>;

/** Works out what `order` needs known before it can be carried out on `floor`. */
async function workedOut(
  order: Exclude<
    Errand,
    {
<<<<<<< HEAD
      do:
        | 'back'
        | 'share'
        | 'claim'
        | 'follow'
        | 'heard'
        | 'redeem'
        | 'visit'
        | 'woke'
        | 'notify';
=======
      do: 'back' | 'share' | 'mark' | 'claim' | 'follow' | 'heard' | 'redeem';
>>>>>>> origin/main
    }
  >,
  floor: Floor,
): Promise<Ready> {
  switch (order.do) {
    case 'buy': {
      return buying(roomAt(order.room), floor);
    }
    case 'take': {
      return taking(order, floor);
    }
    case 'light': {
      return lighting(order, floor);
    }
    case 'go': {
      return going(roomAt(order.room), floor);
    }
    case 'pick': {
      return picking(order, floor);
    }
    case 'pin': {
      return pinning(order, floor);
    }
    case 'strike': {
      return striking(order, floor);
    }
    case 'risen': {
      return ({ account }) => {
        // Said by every page it was watched on, and paid for once.
        if (floor.ledger.deathOf(account) === null) return null;
        floor.ledger.rise(account);
        levied(floor, account, { on: 'resurrection' });
        return null;
      };
    }
    case 'free': {
      return ({ account }) => {
        if (!floor.isPreview) return 'not-here';
        credited(floor, account, order.count);
        return null;
      };
    }
    default: {
      return order satisfies never;
    }
  }
}

/**
 * What `workedOut` has of an `order` of `account`'s, the way back, all that is
 * done with a cubon, and all about a creature of theirs. Whoever has done
 * anything else where they turned up has `stayed` there.
 */
export async function readied(
  order: Errand,
  floor: Floor,
  account: string,
): Promise<Ready> {
  if (order.do === 'back') return goingBack(floor);
  if (order.do === 'share') return sharing(order, floor, account);
  if (order.do === 'mark') return marking(order, floor);
  if (order.do === 'claim') return claiming(order, floor);
  if (order.do === 'follow') return following(order, floor);
  if (order.do === 'heard') return hearing(order, floor);
  if (order.do === 'redeem') return redeeming(order, floor);
  if (order.do === 'visit') return visiting(order, floor, account);
  if (order.do === 'woke') return knowing(order, floor);
  if (order.do === 'notify') return notifying(order, floor);
  const ready = await workedOut(order, floor);
  return (orderer) => {
    const balance = (): number =>
      floor.ledger.pocketOf(orderer.account).balance;
    const had = balance();
    const denied = ready(orderer);
    if (denied === null) stayed(floor, orderer, had - balance());
    return denied;
  };
}
