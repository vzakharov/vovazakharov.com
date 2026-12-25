import { pick } from '@/kernel/shared/lib/collections';

import {
  type Gift,
  type Ledger,
  type Location,
  type News,
  overlaid,
  type Owed,
  pocketOwnerOf,
  type Taxed,
  type WithDeath,
} from '@/cube/shared/backend-protocol';
import {
  type Altered,
  alteredBy,
  type Purse,
  purseOf,
} from '@/cube/entities/ledger';

import { type Spent, spentAfter } from './spent';

export type WithGift = {
  /** What was just given for showing up, until the page has said so; else null. */
  gift: Gift | null;
};

type WithTax = {
  /** The tax the player has just paid, until the page has shown it; else null. */
  tax: Taxed | null;
};

/** A tax yet to be taken, and the instant it is, by the page's own clock, in milliseconds. */
export type Owing = Owed & { falls: number };

/** What the player is to pay for where they have turned up, while they may still go back; else null. */
type WithOwed = { owed: Owing | null };

/** What the player owns, as the world has told it. */
export type Owned = {
  purse: Purse | null;
  /** When the next gift may come, for a player who has had a month's; else null. */
  giftsFrom: number | null;
};

/** All a page has been told of the world. */
export type Told = WithGift &
  WithTax &
  WithOwed &
  Owned &
  WithDeath & {
    ledger: Ledger;
    /** `ledger` as the world shows it. */
    altered: Altered;
    /** The public ID the world knows this page's player by. */
    player: string | null;
    /** The presence id of this page's body, as a being's `prey` names it. */
    body: string | null;
    /** How many they set alight that have yet to kill them. */
    sins: number;
    /** Where the player left with something hunting them, for a walk to start from; else null. */
    left: Location | null;
    /** Whether `purse` is as the server has it: untrue from a sign-in until its hello is answered. */
    isCaughtUp: boolean;
    /** What the player has just paid, until the page has shown it; else null. */
    spent: Spent | null;
  };

/** What a page knows before the world has said anything, starting from `ledger`. */
export const toldFrom = (ledger: Ledger): Told => ({
  ledger,
  altered: alteredBy(ledger),
  player: null,
  body: null,
  purse: null,
  sins: 0,
  isCaughtUp: false,
  spent: null,
  tax: null,
  owed: null,
  death: null,
  gift: null,
  giftsFrom: null,
  left: null,
});

/** `told` once `news` is in; an answer changes nothing by itself. */
export function telling(told: Told, news: News): Told {
  switch (news.news) {
    case 'welcome': {
      const { player, gift = null, giftsFrom = null, left = null } = news;
      const purse = purseOf(told.ledger, player);
      const own = pick(news, 'player', 'body', 'sins');
      // What is owed is told of next, where anything still is.
      return { ...told, ...own, gift, giftsFrom, purse, left, owed: null };
    }
    case 'entries': {
      const { ledger: before, altered, player, isCaughtUp, spent } = told;
      const had = told.purse?.balance ?? null;
      const ledger = overlaid(before, news.entries);
      if (ledger === before) return told;
      const purse = player === null ? null : purseOf(ledger, player);
      return {
        ...told,
        ledger,
<<<<<<< HEAD:src/cube/features/link/lib/told.ts
        // The mesh is rebuilt when this changes, and shows neither what players hold nor what they scored.
        altered: news.entries.some(
          ({ about }) => about !== 'player' && about !== 'scores',
        )
=======
        // The mesh is rebuilt when this changes, which no player's entry asks for.
        altered: news.entries.some((entry) => pocketOwnerOf(entry) === null)
>>>>>>> origin/main:src/cube/pages/cube/lib/told.ts
          ? alteredBy(ledger)
          : altered,
        purse,
        spent: isCaughtUp
          ? spentAfter(spent, had, purse?.balance ?? null)
          : null,
      };
    }
    case 'death': {
      const { death } = news;
      return { ...told, death, spent: null, tax: null, owed: null };
    }
    case 'sins': {
      return { ...told, ...pick(news, 'sins') };
    }
    case 'owed': {
      const { owed } = news;
      if (owed === null) return { ...told, owed };
      const falls = performance.now() + owed.waitsMs;
      return { ...told, tax: null, owed: { ...owed, falls } };
    }
    case 'taxed': {
      return { ...told, tax: pick(news, 'on', 'price'), owed: null };
    }
    case 'answer': {
      return told;
    }
    default: {
      return news satisfies never;
    }
  }
}

/** `told` with nobody signed in: what one player alone was told is gone. */
export const signedOut = ({ ledger, altered }: Told): Told => ({
  ...toldFrom(ledger),
  altered,
});

/** The last entry `ledger` has word of. */
export function lastSeq(ledger: Ledger): number {
  let last = 0;
  for (const { seq } of ledger.values()) last = Math.max(last, seq);
  return last;
}
