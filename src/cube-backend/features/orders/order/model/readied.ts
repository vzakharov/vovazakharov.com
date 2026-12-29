import type { Command } from '@/cube/shared/backend-protocol';
import { roomAt } from '@/cube/entities/world';

import { picking, pinning } from '../../drawings';
import { type Floor, levied, type Ready } from '../../floor';
import { buying, going } from '../../lots';
import { lighting, striking, taking } from '../../matches';
import { goingBack, settled } from '../../taxes';

/** What a signed-in player tells the world to do, a hello aside. */
export type Order = Exclude<Command, { do: 'hello' }>;

/** An order that is about something in the rooms: any but to record a score. */
type Errand = Exclude<Order, { do: 'record' }>;

/** Works out what `order` needs known before it can be carried out on `floor`. */
async function workedOut(
  order: Exclude<Errand, { do: 'back' }>,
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
        if (!floor.givesFreely) return 'not-here';
        const pocket = floor.ledger.pocketOf(account);
        floor.write({ ...pocket, balance: pocket.balance + order.count });
        return null;
      };
    }
    default: {
      return order satisfies never;
    }
  }
}

/**
 * What `workedOut` has of `order`, and the way back. Whoever has done anything
 * else where they turned up has come to stay, and pays for it at once.
 */
export async function readied(order: Errand, floor: Floor): Promise<Ready> {
  if (order.do === 'back') return goingBack(floor);
  const ready = await workedOut(order, floor);
  return (orderer) => {
    const denied = ready(orderer);
    if (denied === null) settled(floor, orderer.account, orderer.epochMs);
    return denied;
  };
}
