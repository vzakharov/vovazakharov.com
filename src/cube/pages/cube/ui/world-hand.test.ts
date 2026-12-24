import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { arrivedOn, type Find, matchesPriceOf } from '@/cube/entities/world';
import { type Aim, type Player, standingAt } from '@/cube/features/player';

import type { MatchesPrompt } from '../lib/matches-prompt';
import { NOBODY_SIGNED_IN } from '../lib/nobody';
import type { WorldLink } from '../lib/world-link';
import { worldHand } from './world-hand';

const ROOM = { n: 1, x: 0n, y: 0n };

/** More than any find of floor 1 costs. */
const RICH = 10 * matchesPriceOf(1, 1);

const PLAYER = standingAt(arrivedOn(1));

const lies = (as: Find['as'], matches: number): Aim => ({
  at: 'find',
  find: { room: ROOM, at: [0.5, 0, 0.5], yaw: 0, as, matches },
});

/** What a hand at `aim`, a matchbox of two, shows, asks and lets through, over what `link` says. */
function atMatches(link: Partial<WorldLink>, aim = lies('matchbox', 2)) {
  const shown: Array<MatchesPrompt | null> = [];
  let asked = 0;
  const hand = worldHand(
    { ...NOBODY_SIGNED_IN, ...link },
    (prompt) => {
      shown.push(prompt);
    },
    () => {
      asked += 1;
    },
  );
  const line = () => {
    hand.follow(PLAYER, aim);
    return shown.at(-1)?.line;
  };
  return {
    line,
    tag: () => shown.at(-1)?.tag,
    press: () => hand.press(aim, PLAYER),
    asked: () => asked,
  };
}

const holding = (balance: number, ...counts: number[]): Partial<WorldLink> => ({
  isSignedIn: () => true,
  purse: () => ({
    balance,
    matchboxes: counts.map((matches, i) => ({
      room: `9/0/${String(i)}`,
      matches,
    })),
    holdings: new Map(),
  }),
});

describe('worldHand by a matchbox', () => {
  it('offers it to a player signed out, and asks for an account at the press', () => {
    const { line, press, asked } = atMatches({});
    assert.deepEqual(line(), { says: 'take' });
    assert.equal(asked(), 0);
    assert.equal(press(), false);
    assert.equal(asked(), 1);
    assert.deepEqual(line(), { says: 'take' });
  });

  it('says the world is out of reach while it has not told a player what they hold', () => {
    const { line, press, asked } = atMatches({ isSignedIn: () => true });
    assert.equal(press(), false);
    assert.equal(asked(), 0);
    assert.deepEqual(line(), { says: 'refused', why: 'away' });
  });

  it('lets a press through that the purse runs to, and says it of no other', () => {
    const rich = atMatches(holding(matchesPriceOf(1, 2)));
    assert.deepEqual(rich.line(), { says: 'take' });
    assert.equal(rich.press(), true);
    const poor = atMatches(holding(matchesPriceOf(1, 2) - 1));
    assert.deepEqual(poor.line(), { says: 'short' });
    assert.equal(poor.press(), false);
    assert.equal(rich.asked() + poor.asked(), 0);
  });

  it('prices the loose matches that fit, and says why where none does', () => {
    const loose = lies('matches', 3);
    const fits = atMatches(holding(RICH, 40, 38), loose);
    assert.deepEqual(fits.line(), { says: 'take' });
    const price = matchesPriceOf(1, 2);
    assert.deepEqual(fits.tag(), { on: 'matches', price, count: 2 });
    for (const [held, why] of [
      [[], 'no-box'],
      [[40, 40], 'full'],
    ] as const) {
      const none = atMatches(holding(RICH, ...held), loose);
      assert.deepEqual(none.line(), { says: 'refused', why });
      assert.equal(none.press(), false);
    }
  });
});

/** A match held up. */
const FRESH = {
  box: '9/0/1',
  next: null,
  state: 'fresh',
  stateFor: 1,
  caughtFor: 0,
  burnt: 0,
  flickedFor: null,
  handsUp: 1,
  away: false,
} as const;

/** The line a hand shows with a match `over` a fresh one held up in it, at `aim`. */
const lineWith = (
  over: Partial<NonNullable<Player['match']>>,
  aim: Aim | null = null,
  isPressed = false,
) => {
  let line: unknown = null;
  const hand = worldHand(
    { ...NOBODY_SIGNED_IN, ...holding(0, 3, 0) },
    (prompt) => {
      line = prompt?.line;
    },
    () => {
      assert.fail('asked for an account');
    },
  );
  const match = { ...FRESH, ...over };
  const player = { ...PLAYER, match };
  if (isPressed) assert.equal(hand.press(aim, player), true);
  hand.follow(player, aim);
  return line;
};

describe('worldHand by the welcome matchbox', () => {
  const welcome: Aim = {
    at: 'find',
    find: {
      room: ROOM,
      at: [0.5, 0, 0.5],
      yaw: 0,
      as: 'matchbox',
      matches: 1,
      isWelcome: true,
    },
  };

  it('is a gift, to a player with no cubles too', () => {
    const { line, tag, press } = atMatches(holding(0), welcome);
    assert.deepEqual(line(), { says: 'take' });
    assert.deepEqual(tag(), { on: 'welcome', price: 0 });
    assert.equal(press(), true);
  });

  it('asks for an account at the press', () => {
    const { press, asked } = atMatches({}, welcome);
    assert.equal(press(), false);
    assert.equal(asked(), 1);
  });

  it('is gone from its room for whoever has a box from there, and no one else', () => {
    const seenBy = (link: Partial<WorldLink>) =>
      worldHand(
        { ...NOBODY_SIGNED_IN, ...link },
        () => {
          assert.fail('showed something unasked');
        },
        () => {
          assert.fail('asked for an account');
        },
      );
    assert.equal(seenBy({}).altered().taken.has('9/0/0'), false);
    const theirs = seenBy(holding(0, 1));
    assert.equal(theirs.altered().taken.has('9/0/0'), true);
    // The mesh is packed anew whenever this is another object.
    assert.equal(theirs.altered(), theirs.altered());
  });
});

describe('worldHand with a match in the hands', () => {
  it('says how to strike a fresh one, and how to be done with a burning one', () => {
    assert.deepEqual(lineWith({}), { says: 'strike', key: '2' });
    assert.deepEqual(lineWith({ state: 'lit' }), { says: 'burn', key: '2' });
    assert.deepEqual(lineWith({ box: '8/0/0' }), { says: 'strike', key: null });
  });

  it('says a box is empty only once a match is asked of it', () => {
    const empty = { state: 'empty' } as const;
    assert.deepEqual(lineWith(empty), { says: 'strike', key: '2' });
    const tried = lineWith(empty, null, true);
    assert.deepEqual(tried, { says: 'refused', why: 'empty' });
  });

  it('takes out the box of a key, and tells the hand whether its own is empty', () => {
    const link = { ...NOBODY_SIGNED_IN, ...holding(0, 3, 0) };
    const hand = worldHand(
      link,
      () => {
        assert.fail('showed something unasked');
      },
      () => {
        assert.fail('asked for an account');
      },
    );
    hand.slot(2);
    assert.deepEqual(hand.heard(PLAYER).match, { box: '9/0/1' });
    hand.slot(3);
    assert.equal(hand.heard(PLAYER).match, null);
    const having = (box: string): Player => ({
      ...PLAYER,
      match: { ...FRESH, box },
    });
    assert.equal(hand.heard(having('9/0/0')).isEmpty, false);
    assert.equal(hand.heard(having('9/0/1')).isEmpty, true);
  });

  it('says nothing of one on its way out of the hands, or beside a door', () => {
    assert.equal(lineWith({ away: true }), null);
    assert.equal(lineWith({ state: 'lit', flickedFor: 0.1 }), null);
    assert.equal(lineWith({ state: 'thrown', away: true }), null);
    const door: Aim = {
      at: 'door',
      door: { ...ROOM, isEast: true, toward: 1, openFor: 0, shutAt: null },
    };
    assert.equal(lineWith({ state: 'lit' }, door), null);
  });
});
