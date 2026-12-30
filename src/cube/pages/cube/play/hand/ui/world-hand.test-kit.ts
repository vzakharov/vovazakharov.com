import assert from 'node:assert/strict';

import {
  arrivedOn,
  BOX_IN_MATCHES,
  type Find,
  priceOf,
  type Room,
  STRAIGHT,
  type Takeable,
} from '@/cube/entities/world';
import { NOBODY_SIGNED_IN, type WorldLink } from '@/cube/features/link';
import { type Aim, type Player, standingAt } from '@/cube/features/player';

import type { MatchesPrompt } from '../../../matches';
import { worldHand } from './world-hand';

export const ROOM = { n: 1, x: 0n, y: 0n };

/** Where things are cheap enough for a tax to be taken with their price. */
export const DEEP = { n: 40, x: 0n, y: 0n };

/** More than any find of floor 1 costs. */
export const RICH = 10 * priceOf('find', 1, BOX_IN_MATCHES + 1);

export const PLAYER = standingAt(arrivedOn(1));

/** Where a thing lies in it for the taking. */
export const LYING = { room: ROOM, at: [0.5, 0, 0.5], yaw: 0 } as const;

export const lies = (as: Find['as'], matches: number, room = ROOM): Aim => ({
  at: 'find',
  find: { ...LYING, room, as, matches },
});

/** The player with a hand on its way to `find`. */
export const reachingFor = (find: Takeable): Player => ({
  ...PLAYER,
  found: {
    find,
    stage: 'reaching',
    foundFor: 0,
    overFor: 0,
    held: null,
    wasCarried: false,
    told: null,
  },
});

/** What a frame knows of rooms with nothing in them. */
export const NOTHING_NEAR = {
  lyingIn: () => null,
  penIn: () => null,
  settingOf: () => null,
  pinIn: () => null,
  portalNear: () => null,
  signOf: () => null,
  slants: STRAIGHT,
};

/** What a hand is at that looks away from all there is. */
export const AT_NOTHING = { aim: null, target: null };

/** A hand over what `link` says, which fails the test by asking the page for anything `handing` does not take. */
export const handOver = (
  link: Partial<WorldLink>,
  handing: Partial<Parameters<typeof worldHand>[1]>,
) =>
  worldHand(
    { ...NOBODY_SIGNED_IN, ...link },
    {
      show: () => {
        assert.fail('showed something unasked');
      },
      signIn: () => {
        assert.fail('asked for an account');
      },
      jot: () => {
        assert.fail('had a sheet out');
      },
      toPin: () => link.purse?.()?.sheets.at(-1) ?? null,
      drawn: () => assert.fail('looked at a sheet'),
      hang: () => {
        assert.fail('hung a drawing');
      },
      ...handing,
    },
  );

/** What a hand at `aim`, `player`'s, shows, asks and lets through, over what `link` says. */
export function handAt(
  link: Partial<WorldLink>,
  aim: Aim,
  player: Player = PLAYER,
) {
  const shown: Array<MatchesPrompt | null> = [];
  let asked = 0;
  const jotted: Room[] = [];
  const hand = handOver(link, {
    show: (prompt) => {
      shown.push(prompt);
    },
    signIn: () => {
      asked += 1;
    },
    jot: (pinIn) => {
      jotted.push(pinIn);
    },
  });
  const line = () => {
    hand.follow(player, { aim, target: null });
    return shown.at(-1)?.line;
  };
  return {
    line,
    tag: () => shown.at(-1)?.tag,
    press: () => hand.press(aim, player),
    asked: () => asked,
    jotted,
  };
}

/** The world told by a player holding `balance`, and boxes of so many matches each. */
export const holding = (
  balance: number,
  ...counts: number[]
): Partial<WorldLink> => ({
  isSignedIn: () => true,
  purse: () => ({
    balance,
    reserved: 0,
    matchboxes: counts.map((matches, i) => ({
      room: `9/0/${String(i)}`,
      matches,
    })),
    pens: [],
    sheets: [],
<<<<<<< HEAD
    cubons: [],
    holdings: new Map(),
=======
    holdings: new Set(),
>>>>>>> c6e68c15e18db4554aee53ef1a4bc6c8d938a998
    deeds: new Map(),
  }),
});

export const TAX = 20;

/** What `link` says, of a player who owes `TAX`. */
export const owing = (link: Partial<WorldLink>): Partial<WorldLink> => ({
  ...link,
  owed: () => ({ price: TAX }),
});
