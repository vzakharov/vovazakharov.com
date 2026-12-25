import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { setImmediate } from 'node:timers/promises';

import {
  pinPriceOf,
  roomKey,
  sheetPriceOf,
  UNALTERED,
} from '@/cube/entities/world';
import type { Aim } from '@/cube/features/player';

import type { WorldLink } from '../lib/world-link';
import {
  handAt,
  handOver,
  holding,
  NOTHING_NEAR,
  PLAYER,
  ROOM,
} from './world-hand.test-kit';

/** What `holding` says of a player who has a sheet of paper besides. */
const withSheet = (balance: number): Partial<WorldLink> => {
  const purse = holding(balance).purse?.() ?? null;
  return {
    isSignedIn: () => true,
    purse: () => purse && { ...purse, sheet: { room: '20/3/4', beat: 5 } },
  };
};

describe('worldHand by a sheet of paper', () => {
  const sheet: Aim = { at: 'sheet' };
  const price = sheetPriceOf(1);

  it('picks it up for its price, and has it put before the player', async () => {
    const asked: unknown[] = [];
    const { line, tag, press, jotted } = handAt(
      {
        ...holding(price),
        ask: async (what) => {
          asked.push(what);
          return Promise.resolve(null);
        },
      },
      sheet,
    );
    assert.deepEqual(line(), { says: 'take' });
    assert.deepEqual(tag(), { on: 'sheet', price });
    assert.equal(press(), true);
    assert.deepEqual(asked, [{ do: 'pick', room: roomKey(ROOM) }]);
    assert.deepEqual(jotted, []);
    await setImmediate();
    assert.deepEqual(jotted, [null]);
  });

  it('says why the world refuses, and puts nothing before them', async () => {
    const lost = handAt(
      { ...holding(price), ask: async () => Promise.resolve('nothing-there') },
      sheet,
    );
    lost.press();
    await setImmediate();
    assert.deepEqual(lost.line(), { says: 'refused', why: 'nothing-there' });
    assert.deepEqual(lost.jotted, []);
  });

  it('is out of reach to whoever is short of its price or holds one already', () => {
    const poor = handAt(holding(price - 1), sheet);
    assert.deepEqual(poor.line(), { says: 'short' });
    assert.equal(poor.press(), false);
    const laden = handAt(withSheet(price), sheet);
    assert.deepEqual(laden.line(), { says: 'refused', why: 'has-sheet' });
    assert.equal(laden.press(), false);
  });
});

describe('worldHand by the place for a drawing', () => {
  const pin: Aim = { at: 'pin' };
  const price = pinPriceOf(1);

  it('has the sheet put before the player, to pin there, and charges nothing itself', () => {
    const { line, tag, press, jotted } = handAt(
      { ...withSheet(price), ask: () => assert.fail('asked the world') },
      pin,
    );
    assert.deepEqual(line(), { says: 'pin' });
    assert.deepEqual(tag(), { on: 'pin', price });
    assert.equal(press(), true);
    assert.deepEqual(jotted, [ROOM]);
  });

  it('says there is nothing to pin to a player with no sheet, and what one costs to pin', () => {
    const { line, tag, press } = handAt(holding(price), pin);
    assert.deepEqual(line(), { says: 'refused', why: 'no-sheet' });
    assert.deepEqual(tag(), { on: 'pin', price });
    assert.equal(press(), false);
  });

  it('is there until a drawing hangs in it', () => {
    const spot = {
      at: { u: 0.5, v: 0.3 },
      facing: { u: 0, v: 1 },
      hungAt: 0.29,
    };
    const known = { ...NOTHING_NEAR, pinIn: () => spot };
    const pinSeen = (drawings: ReadonlySet<string>) => {
      const altered = { ...UNALTERED, drawings };
      const hand = handOver({ altered: () => altered }, {});
      return hand.around(PLAYER, known, 0).pin;
    };
    assert.equal(pinSeen(new Set()), spot);
    assert.equal(pinSeen(new Set([roomKey(PLAYER.pose)])), null);
  });
});
