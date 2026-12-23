import { pick } from '@/kernel/shared/lib/collections';

import {
  type Carries,
  type Command,
  type Denial,
  MATCH_BURNS_FOR,
  type Writing,
} from '@/cube/shared/backend-protocol';
import { EYE_HEIGHT } from '@/cube/shared/lib/body';
import type { AtEpoch } from '@/cube/shared/lib/clock';
import {
  arrivedHome,
  endsOf,
  fareOf,
  fineOf,
  holesOf,
  lotSign,
  matchPriceOf,
  maze,
  mazeDoored,
  parent,
  planted,
  portalNear,
  priceOf,
  type Room,
  roomAt,
  roomKey,
  type Setting,
  settingOf,
  traits,
  type WithAltered,
} from '@/cube/entities/world';
import {
  mannequinFeet,
  mannequinIn,
  mannequinYaw,
  POINTS_WITHIN,
} from '@/cube/features/happenings';

import type { WithPlace } from '@/cube-backend/entities/ledger';
import type { Beings } from '@/cube-backend/features/beings';

import type { Carry, WithLedger } from './players';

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
  WithAltered &
  WithLedger & {
    /** Writes an entry of the ledger, and has whoever it concerns told of it. */
    write: (writing: Writing) => void;
    ignite: Beings['ignite'];
    isStoodBy: Beings['isStoodBy'];
    carry: Carry;
    /** When each account last struck a match, in milliseconds since the epoch. */
    struck: Map<string, number>;
  };

/** How much later than it burns out a match still lights, for the wire's sake. */
const WIRE_S = 5;

/** The items that can be spent, and the word for having too few of each. */
type Item = keyof Carries;
const SPENT = ['match'] as const satisfies readonly Item[];
type Spent = (typeof SPENT)[number];
const OUT_OF: Record<Spent, Denial> = { match: 'no-match' };

/** What something takes from whoever does it. */
type Cost = {
  cubles?: number;
  items?: Partial<Record<Spent, number>>;
};

/** Who gives an order, from where, and when in milliseconds since the epoch. */
type Orderer = WithPlace & AtEpoch & { account: string };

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

/** `carries` with `count` more of `item`, or fewer where it is negative. */
function carrying(carries: Carries, item: Item, count: number): Carries {
  const { [item]: held = 0, ...others } = carries;
  const left = held + count;
  return left > 0 ? { ...others, [item]: left } : others;
}

/** Takes `cost` from `account` whole, or says what they are short of and takes none. */
function charged(
  { ledger, write }: Floor,
  account: string,
  { cubles = 0, items = {} }: Cost,
): Denial | null {
  const pocket = ledger.pocketOf(account);
  const { balance } = pocket;
  let { carries } = pocket;
  for (const item of SPENT) {
    const count = items[item] ?? 0;
    if ((carries[item] ?? 0) < count) return OUT_OF[item];
    carries = carrying(carries, item, -count);
  }
  if (balance < cubles) return 'short';
  write({ ...pocket, balance: balance - cubles, carries });
  return null;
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
    const denied = charged(floor, account, { cubles: priceOf(room.n) });
    if (denied !== null) return denied;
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
    const denied = charged(floor, account, { cubles: matchPriceOf(room.n) });
    if (denied !== null) return denied;
    const pocket = ledger.pocketOf(account);
    const carries = carrying(pocket.carries, 'match', 1);
    write({ ...pocket, carries: { ...carries, matchbox: 1 } });
    write({ about: 'matchbox', room: key });
    return null;
  };
}

async function lighting(room: Room, floor: Floor): Promise<Ready> {
  const { altered, write, ignite, struck } = floor;
  const key = roomKey(room);
  const setting = await settingAt(room);
  const portal = portalNear(rolled, room, POINTS_WITHIN);
  return ({ account, at, epochMs }) => {
    if (!isBy(at, room)) return 'too-far';
    const { mannequins } = altered();
    const standing = mannequinIn(setting, room.n, epochMs / 1000, mannequins);
    if (standing === null) return 'nothing-there';
    const burntFor = (epochMs - (struck.get(account) ?? -Infinity)) / 1000;
    if (burntFor > MATCH_BURNS_FOR + WIRE_S) return 'no-match';
    const denied = charged(floor, account, { cubles: fineOf(room.n) });
    if (denied !== null) return denied;
    write({ about: 'mannequin', room: key, beat: null });
    const { beat, chance } = standing;
    const [u, , v] = mannequinFeet(chance);
    const feet = {
      room: key,
      u,
      v,
      eyeAbove: EYE_HEIGHT,
      scale: 1,
      yaw: mannequinYaw(room, chance, portal),
    };
    ignite({ room, beat, feet, by: account }, epochMs);
    return null;
  };
}

/** Going to a room is a step, so a being that waits for one keeps them where they are. */
const going =
  (room: Room, floor: Floor): Ready =>
  ({ account, epochMs }) => {
    const key = roomKey(room);
    const lot = floor.altered().sold.get(key);
    if (lot?.owner !== account) return 'not-yours';
    if (floor.isStoodBy(account, epochMs)) return 'stood-by';
    const denied = charged(floor, account, { cubles: fareOf(room.n) });
    if (denied !== null) return denied;
    const { u, v, yaw, eyeAbove, scale } = arrivedHome(room, lot.mount);
    floor.carry(account, { room: key, u, v, yaw, eyeAbove, scale });
    return null;
  };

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
    case 'go': {
      return going(roomAt(order.room), floor);
    }
    case 'strike': {
      return ({ account, epochMs }) => {
        const denied = charged(floor, account, { items: { match: 1 } });
        if (denied === null) floor.struck.set(account, epochMs);
        return denied;
      };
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
