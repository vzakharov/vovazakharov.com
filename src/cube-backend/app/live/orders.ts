import { pick } from '@/kernel/shared/lib/collections';

import type { Command, Denial, Writing } from '@/cube/shared/backend-protocol';
import type { AtEpoch } from '@/cube/shared/lib/clock';
import {
  endsOf,
  EYE_HEIGHT,
  fineOf,
  holesOf,
  lotSign,
  matchboxPriceOf,
  maze,
  mazeDoored,
  parent,
  planted,
  priceOf,
  type Room,
  roomAt,
  roomKey,
  type Setting,
  settingOf,
  traits,
  type WithAltered,
} from '@/cube/entities/world';
import { mannequinFeet, mannequinIn } from '@/cube/features/happenings';

import type { ServerLedger, WithPlace } from '@/cube-backend/entities/ledger';

import type { Beings } from './beings';

/** What a signed-in player tells the world to do, a hello aside. */
export type Order = Exclude<Command, { do: 'hello' }>;

/** What holds in this world whatever players do. */
export type Rules = {
  /** Whether a matchbox was put in `setting`'s room when the world was made. */
  hasMatchbox: (setting: Setting) => boolean;
  /** Whether cubles are given here for the asking. */
  givesFreely: boolean;
};

/** The world as an order finds it, and what it may do there. */
export type Floor = Rules &
  WithAltered & {
    ledger: ServerLedger;
    /** Writes an entry of the ledger, and has whoever it concerns told of it. */
    write: (writing: Writing) => void;
    ignite: Beings['ignite'];
  };

/** Who gives an order, from where, and when in milliseconds since the epoch. */
export type Orderer = WithPlace & AtEpoch & { account: string };

/**
 * An order with all that must be hashed for it known, so that checking it and
 * carrying it out is one synchronous run, which no other order comes between.
 * Null once done; denied, it has changed nothing.
 */
export type Ready = (orderer: Orderer) => Denial | null;

const rolled = maze(planted.seed);
const walls = mazeDoored(rolled);
const rolledTraits = traits(planted.seed);

const settingAt = async (room: Room): Promise<Setting> =>
  settingOf(walls, rolledTraits, room, (await holesOf(planted, [room]))(room));

/** Takes `price` cubles from `account`; false, taking none, where it is short. */
function charged(
  { ledger, write }: Floor,
  account: string,
  price: number,
): boolean {
  const pocket = ledger.pocketOf(account);
  if (pocket.balance < price) return false;
  write({ ...pocket, balance: pocket.balance - price });
  return true;
}

const apart = (a: bigint, b: bigint): bigint => (a > b ? a - b : b - a);

/** Whether a body at `at` stands in `room` or one that shares a wall with it. */
function isBy(at: WithPlace['at'], room: Room): boolean {
  if (at === null || at.ashore) return false;
  const { n, x, y } = roomAt(at.pose.room);
  return n === room.n && apart(x, room.x) + apart(y, room.y) <= 1n;
}

async function buying(room: Room, floor: Floor): Promise<Ready> {
  const { altered, write } = floor;
  const key = roomKey(room);
  const known = await holesOf(
    planted,
    room.n === 1 ? [room] : [room, parent(room)],
  );
  return ({ account, at }) => {
    if (!isBy(at, room)) return 'too-far';
    const { sold } = altered();
    if (sold.has(key)) return 'sold';
    const sign = lotSign(walls, { sold, viewer: account }, room, endsOf(known));
    if (sign === null) return 'nothing-there';
    if (!charged(floor, account, priceOf(room.n))) return 'short';
    // The world's own mount, whatever the page's was worked out from.
    const mount = pick(sign, 'at', 'facing', 'onPost');
    write({ about: 'room', room: key, owner: account, mount });
    return null;
  };
}

async function taking(room: Room, floor: Floor): Promise<Ready> {
  const { ledger, altered, write, hasMatchbox } = floor;
  const key = roomKey(room);
  const setting = await settingAt(room);
  return ({ account, at }) => {
    if (!isBy(at, room)) return 'too-far';
    if (altered().taken.has(key) || !hasMatchbox(setting))
      return 'nothing-there';
    if (ledger.pocketOf(account).carries.includes('matchbox')) return 'has-one';
    if (!charged(floor, account, matchboxPriceOf(room.n))) return 'short';
    const pocket = ledger.pocketOf(account);
    write({ ...pocket, carries: [...pocket.carries, 'matchbox'] });
    write({ about: 'matchbox', room: key });
    return null;
  };
}

async function lighting(room: Room, floor: Floor): Promise<Ready> {
  const { ledger, altered, write, ignite } = floor;
  const key = roomKey(room);
  const setting = await settingAt(room);
  return ({ account, at, epochMs }) => {
    if (!isBy(at, room)) return 'too-far';
    const { mannequins } = altered();
    const standing = mannequinIn(setting, room.n, epochMs / 1000, mannequins);
    if (standing === null) return 'nothing-there';
    if (!ledger.pocketOf(account).carries.includes('matchbox'))
      return 'no-matchbox';
    if (!charged(floor, account, fineOf(room.n))) return 'short';
    write({ about: 'mannequin', room: key, beat: null });
    const { beat, chance } = standing;
    const [u, , v] = mannequinFeet(chance);
    const feet = {
      room: key,
      u,
      v,
      eyeAbove: EYE_HEIGHT,
      scale: 1,
      yaw: 2 * Math.PI * chance('yaw'),
    };
    ignite({ room, beat, feet, by: account }, epochMs);
    return null;
  };
}

/** Works out what `order` needs known before it can be carried out on `floor`. */
export async function readied(order: Order, floor: Floor): Promise<Ready> {
  switch (order.do) {
    case 'buy': {
      return buying(roomAt(order.room), floor);
    }
    case 'take': {
      return taking(roomAt(order.room), floor);
    }
    case 'light': {
      return lighting(roomAt(order.room), floor);
    }
    case 'risen': {
      return ({ account }) => {
        floor.ledger.rise(account);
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
