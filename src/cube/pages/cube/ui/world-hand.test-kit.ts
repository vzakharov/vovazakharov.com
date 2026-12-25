import assert from 'node:assert/strict';

import {
  arrivedOn,
  type Find,
  matchboxPriceOf,
  type Room,
} from '@/cube/entities/world';
import { type Aim, standingAt } from '@/cube/features/player';

import type { MatchesPrompt } from '../lib/matches-prompt';
import { NOBODY_SIGNED_IN } from '../lib/nobody';
import type { WorldLink } from '../lib/world-link';
import { worldHand } from './world-hand';

export const ROOM = { n: 1, x: 0n, y: 0n };

/** More than any find of floor 1 costs. */
export const RICH = 10 * matchboxPriceOf(1, 1);

export const PLAYER = standingAt(arrivedOn(1));

export const lies = (as: Find['as'], matches: number): Aim => ({
  at: 'find',
  find: { room: ROOM, at: [0.5, 0, 0.5], yaw: 0, as, matches },
});

/** What a frame knows of rooms with nothing in them. */
export const NOTHING_NEAR = {
  lyingIn: () => null,
  penIn: () => null,
  settingOf: () => null,
  pinIn: () => null,
  portalNear: () => null,
  signOf: () => null,
};

/** A hand over what `link` says, of a page that is to be shown nothing and do nothing but what `handing` hears. */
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
      ...handing,
    },
  );

/** What a hand at `aim` shows, asks and lets through, over what `link` says. */
export function handAt(link: Partial<WorldLink>, aim: Aim) {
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
    hand.follow(PLAYER, { aim, target: null });
    return shown.at(-1)?.line;
  };
  return {
    line,
    tag: () => shown.at(-1)?.tag,
    press: () => hand.press(aim, PLAYER),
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
    sheet: null,
    holdings: new Map(),
  }),
});
