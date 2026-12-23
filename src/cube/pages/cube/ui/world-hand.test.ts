import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { matchPriceOf } from '@/cube/entities/world';
import { type Aim, arrivedOn, standingAt } from '@/cube/features/player';

import type { MatchesPrompt } from '../lib/matches-prompt';
import { NOBODY_SIGNED_IN } from '../lib/nobody';
import type { WorldLink } from '../lib/world-link';
import { worldHand } from './world-hand';

const ROOM = { n: 1, x: 0n, y: 0n };

const PLAYER = standingAt(arrivedOn(1));

const AT_MATCHES: Aim = {
  at: 'find',
  find: { room: ROOM, at: [0.5, 0, 0.5], yaw: 0, as: 'matchbox' },
};

/** What a hand at a matchbox shows, asks and lets through, over what `link` says. */
function atMatches(link: Partial<WorldLink>) {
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
    hand.follow(PLAYER, AT_MATCHES);
    return shown.at(-1)?.line;
  };
  return { line, press: () => hand.press(AT_MATCHES, 1), asked: () => asked };
}

const holding = (balance: number): Partial<WorldLink> => ({
  isSignedIn: () => true,
  purse: () => ({ balance, carries: {}, holdings: new Map() }),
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
    const rich = atMatches(holding(matchPriceOf(1)));
    assert.deepEqual(rich.line(), { says: 'take' });
    assert.equal(rich.press(), true);
    const poor = atMatches(holding(matchPriceOf(1) - 1));
    assert.deepEqual(poor.line(), { says: 'short' });
    assert.equal(poor.press(), false);
    assert.equal(rich.asked() + poor.asked(), 0);
  });
});
