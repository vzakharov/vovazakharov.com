import { pick } from '@/kernel/shared/lib/collections';

import {
  type Command,
  type Denial,
  MATCH_BURNS_FOR,
} from '@/cube/shared/backend-protocol';
import { EYE_HEIGHT } from '@/cube/shared/lib/body';
<<<<<<< HEAD
import type { AtEpoch } from '@/cube/shared/lib/clock';
import type { WithAltered } from '@/cube/entities/ledger';
=======
>>>>>>> origin/main
import {
  arrivedHome,
  chargeFor,
  endsOf,
  fineOf,
  holesOf,
  HOME_TAX,
  lotSign,
  parent,
  planted,
  pocketed,
  portalNear,
  priceOf,
  RESURRECTION_TAX,
  type Room,
  roomAt,
  roomKey,
<<<<<<< HEAD
  type Setting,
  settingOf,
  straightSteps,
  traits,
=======
>>>>>>> origin/main
} from '@/cube/entities/world';
import {
  lightableIn,
  mannequinFeet,
  mannequinYaw,
  POINTS_WITHIN,
} from '@/cube/features/happenings';

import {
  bought,
  charged,
  doored,
  type Floor,
  isBy,
  levied,
  type Ready,
  rolled,
  settingAt,
  WIRE_S,
} from './floor';

/** What a signed-in player tells the world to do, a hello aside. */
export type Order = Exclude<Command, { do: 'hello' }>;

<<<<<<< HEAD
/** An order that is about something in the rooms: any but to record a score. */
export type Errand = Exclude<Order, { do: 'record' }>;

/** A tax that falls due at `epochMs`: whether the next `climbs` for it, and where its player may go back to instead. */
export type Due = Priced & AtEpoch & { climbs: boolean; back: Place };

/** What holds in this world whatever players do. */
export type Rules = {
  /** What lay in `setting`'s room for the taking when the world was made. */
  lyingIn: (setting: Setting) => Find | null;
  /** Whether cubles are given here for the asking. */
  givesFreely: boolean;
};

/** The world as an order finds it, and what it may do there. */
export type Floor = Rules &
  WithAltered &
  WithLedger & {
    /** Writes an entry of the ledger, and has whoever it concerns told of it. */
    write: (writing: Writing) => void;
    /** Tells every page of a player's once what is being done has held. */
    tell: (account: string, news: News) => void;
    ignite: Beings['ignite'];
    isStoodBy: Beings['isStoodBy'];
    carry: Carry;
    /** The match each account struck last: the box it came out of, and when. */
    struck: Map<string, AtEpoch & { box: string }>;
    /** What each account is to pay for where it has turned up. */
    owed: Map<string, Due>;
  };

/** How much later than it burns out a match still lights, for the wire's sake. */
const WIRE_S = 5;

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

/** Takes `cubles` from `account`, or says that they are short of them and takes none. */
export function charged(
  { ledger, write }: Floor,
  account: string,
  cubles: number,
): Denial | null {
  const pocket = ledger.pocketOf(account);
  if (pocket.balance < cubles) return 'short';
  write({ ...pocket, balance: pocket.balance - cubles });
  return null;
}

/**
 * Has `account` pay a tax, and be told so; one who is short of it pays none of
 * it, and nothing is held up. The answer is whether it was paid.
 */
export function levied(floor: Floor, account: string, tax: Taxed): boolean {
  if (charged(floor, account, tax.price) !== null) return false;
  floor.tell(account, { news: 'taxed', ...tax });
  return true;
}

/** Whether a body at `at` stands in `room` or one that shares a wall with it. */
function isBy(at: WithPlace['at'], room: Room): boolean {
  if (at === null || at.ashore) return false;
  const stood = roomAt(at.pose.room);
  return stood.n === room.n && straightSteps(stood, room) <= 1n;
}

=======
>>>>>>> origin/main
async function buying(room: Room, floor: Floor): Promise<Ready> {
  const { altered, write } = floor;
  const key = roomKey(room);
  const known = await holesOf(
    planted,
    room.n === 1 ? [room] : [room, parent(room)],
  );
  return (orderer) => {
    const { account, at } = orderer;
    if (!isBy(at, room)) return 'too-far';
    const { sold } = altered();
    if (sold.has(key)) return 'sold';
    const sign = lotSign(
      doored,
      { sold, viewer: account },
      room,
      endsOf(known),
    );
    if (sign === null) return 'nothing-there';
    const receipt = bought(floor, orderer, priceOf(room.n));
    if (typeof receipt === 'string') return receipt;
    // The world's own mount, whatever the page's was worked out from.
    const mount = pick(sign, 'at', 'facing', 'onPost');
    write({ about: 'room', room: key, owner: account, mount, receipt });
    return null;
  };
}

/**
 * Has a room's find. Each player takes the welcome matchbox for themselves, and
 * nothing but the box they then have says that they did: the ledger's `find`
 * would tell of everyone's.
 */
async function taking(
  { room: key }: Extract<Order, { do: 'take' }>,
  floor: Floor,
): Promise<Ready> {
  const { ledger, altered, write, lyingIn } = floor;
  const room = roomAt(key);
  const find = lyingIn(await settingAt(room));
  return (orderer) => {
    const { account, at } = orderer;
    if (!isBy(at, room)) return 'too-far';
    if (find === null) return 'nothing-there';
    const had = ledger.pocketOf(account).matchboxes;
    const isWelcome = find.isWelcome === true;
    const isTaken = isWelcome
      ? had.some((box) => box.room === key)
      : altered().taken.has(key);
    if (isTaken) return 'nothing-there';
    const got = pocketed(had, find);
    if (typeof got === 'string') return got;
    const { gained, matchboxes } = got;
    const receipt = bought(floor, orderer, chargeFor(find, gained));
    if (typeof receipt === 'string') return receipt;
    write({ ...ledger.pocketOf(account), matchboxes });
    if (!isWelcome)
      write({ about: 'find', room: key, matches: gained, receipt });
    return null;
  };
}

/** Spends a match of `account`'s `box`, or says why they have none there. */
function struckFrom(
  { ledger, write }: Floor,
  account: string,
  box: string,
): Denial | null {
  const { matchboxes, ...pocket } = ledger.pocketOf(account);
  const own = matchboxes.find(({ room }) => room === box);
  if (own === undefined) return 'no-box';
  if (own.matches === 0) return 'empty';
  write({
    ...pocket,
    matchboxes: matchboxes.map((each) =>
      each === own ? { ...own, matches: own.matches - 1 } : each,
    ),
  });
  return null;
}

async function lighting(
  { room: key, box }: Extract<Order, { do: 'light' }>,
  floor: Floor,
): Promise<Ready> {
  const { altered, write, ignite, struck } = floor;
  const room = roomAt(key);
  const setting = await settingAt(room);
  const portal = portalNear(rolled, room, POINTS_WITHIN);
  return (orderer) => {
    const { account, at, epochMs } = orderer;
    if (!isBy(at, room)) return 'too-far';
    const { mannequins } = altered();
    const standing = lightableIn(setting, room.n, epochMs / 1000, mannequins);
    if (standing === null) return 'nothing-there';
    // Its box may be empty by now: this may have been the last match in it.
    const match = struck.get(account);
    const burntFor = (epochMs - (match?.epochMs ?? -Infinity)) / 1000;
    if (match?.box !== box || burntFor > MATCH_BURNS_FOR + WIRE_S)
      return 'no-match';
    const receipt = bought(floor, orderer, fineOf(room.n));
    if (typeof receipt === 'string') return receipt;
    write({ about: 'mannequin', room: key, beat: null, receipt });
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
    const denied = charged(floor, account, HOME_TAX);
    if (denied !== null) return denied;
    const { u, v, yaw, eyeAbove, scale } = arrivedHome(room, lot.mount);
    floor.carry(account, { room: key, u, v, yaw, eyeAbove, scale });
    return null;
  };

/** Works out what `order` needs known before it can be carried out on `floor`. */
export async function readied(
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
    case 'strike': {
      const { box } = order;
      return ({ account, epochMs }) => {
        const denied = struckFrom(floor, account, box);
        if (denied === null) floor.struck.set(account, { box, epochMs });
        return denied;
      };
    }
    case 'risen': {
      return ({ account }) => {
        // Said by every page it was watched on, and paid for once.
        if (floor.ledger.deathOf(account) === null) return null;
        floor.ledger.rise(account);
        levied(floor, account, { on: 'resurrection', price: RESURRECTION_TAX });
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
