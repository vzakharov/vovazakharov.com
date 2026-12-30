import { pick } from '@/kernel/shared/lib/collections';

import {
  type Denial,
  type News,
  type Receipt,
  SCORE_PRICE,
  type Taxed,
} from '@/cube/shared/backend-protocol';
import type { AtEpoch } from '@/cube/shared/lib/clock';
import {
  type Find,
  holesOf,
  type Levy,
  type LyingPen,
  maze,
  mazeDoored,
  planted,
  priceOf,
  type Purchase,
  type Room,
  roomAt,
  type Setting,
  settingOf,
  straightSteps,
  taxOf,
  traits,
} from '@/cube/entities/world';
import type { Creature } from '@/cube/features/happenings';

import type { Seals } from '@/cube-backend/shared/cubons';
import type { Place, WithPlace } from '@/cube-backend/entities/ledger';
import type { Beings } from '@/cube-backend/features/beings';

import type { Chronicle } from './chronicle';
import type { Placing, WithLedger, WithPast } from './players';

/**
 * A tax on turning up somewhere: whether the next `climbs` for it, where its
 * player may go back to instead, and whether it `isWaived`, never to be taken.
 */
export type Tax = {
  levy: Levy;
  climbs: boolean;
  back: Place;
  isWaived?: boolean;
};

/** A tax that falls due at `epochMs`. */
export type Due = Tax & AtEpoch;

/** What holds in this world whatever players do. */
export type Rules = {
  /** What lay in `setting`'s room for the taking when the world was made. */
  lyingIn: (setting: Setting) => Find | null;
  /** What pen did. */
  penIn: (setting: Setting) => LyingPen | null;
  /** Whether this is a world to try things in: cubles are given for the asking. */
  isPreview: boolean;
  /** Every creature made. */
  creatures: readonly Creature[];
};

/** The world as an order finds it, and what it may do there. */
export type Floor = Rules &
  Chronicle &
  Placing &
  WithLedger & {
    /** Tells every page of a player's once what is being done has held. */
    tell: (account: string, news: News) => void;
    ignite: Beings['ignite'];
    /** The match each account struck last: the box it came out of, and when. */
    struck: Map<string, AtEpoch & { box: string }>;
    /** What each account is to pay for where it has turned up. */
    owed: Map<string, Due>;
    seals: Seals;
  };

/** How long past its end a thing still counts, in seconds, to allow for the wire. */
export const WIRE_S = 5;

/** Who gives an order, from where, and when in milliseconds since the epoch. */
type Orderer = WithPast & AtEpoch & { account: string };

/** What an order comes to: null once done, or what it had made for whoever gave it; denied, it has changed nothing. */
export type Answered = Denial | { claim: string } | { room: string } | null;

/**
 * An order with all that must be hashed for it known, so that checking it and
 * carrying it out is one synchronous run, which no other order comes between.
 */
export type Ready = (orderer: Orderer) => Answered;

export const rolled = maze(planted);
export const doored = mazeDoored(rolled);
const rolledTraits = traits(planted.seed);

export const settingAt = async (room: Room): Promise<Setting> =>
  settingOf(doored, rolledTraits, room, (await holesOf(planted, [room]))(room));

/** All that is ever charged for: a purchase, a tax, and a score kept on an arcade machine. */
type Charge = Purchase | Levy | 'score';

function costOf(charge: Charge): number {
  if (charge === 'score') return SCORE_PRICE;
  return 'on' in charge ? taxOf(charge) : priceOf(...charge);
}

/**
 * Takes from `account` what `charge` costs, or says that they are short of it
 * and takes none. No caller says the sum: what is neither a tax nor a score is
 * a `Payable`, and dearer the higher the floor.
 */
export function charged(
  { ledger, write }: Floor,
  account: string,
  charge: Charge,
): Denial | null {
  const cubles = costOf(charge);
  const pocket = ledger.pocketOf(account);
  if (pocket.balance < cubles) return 'short';
  write({ ...pocket, balance: pocket.balance - cubles });
  return null;
}

export function credited(
  { ledger, write }: Floor,
  account: string,
  cubles: number,
): void {
  const pocket = ledger.pocketOf(account);
  write({ ...pocket, balance: pocket.balance + cubles });
}

/**
 * Has `orderer` pay for a change of the world, and answers with the receipt for
 * its entry; or says why they cannot, and takes nothing.
 */
export function bought(
  floor: Floor,
  { account, epochMs }: Orderer,
  purchase: Purchase,
): Receipt | Denial {
  const denied = charged(floor, account, purchase);
  return denied ?? { by: account, paid: priceOf(...purchase), at: epochMs };
}

/** What a page is told of `levy`. */
export const taxedBy = (levy: Levy): Taxed => ({
  ...pick(levy, 'on'),
  price: taxOf(levy),
});

/**
 * Has `account` pay a tax, and be told so; one who is short of it pays none of
 * it, and nothing is held up. The answer is whether it was paid.
 */
export function levied(floor: Floor, account: string, levy: Levy): boolean {
  if (charged(floor, account, levy) !== null) return false;
  floor.tell(account, { news: 'taxed', ...taxedBy(levy) });
  return true;
}

/** Whether a body at `at` stands in `room` or one that shares a wall with it. */
export function isBy(at: WithPlace['at'], room: Room): boolean {
  if (at === null || at.ashore) return false;
  const stood = roomAt(at.pose.room);
  return stood.n === room.n && straightSteps(stood, room) <= 1n;
}
