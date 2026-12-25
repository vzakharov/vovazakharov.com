import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { setImmediate } from 'node:timers/promises';

import { pick } from '@/kernel/shared/lib/collections';

import type { CarriedPen } from '@/cube/shared/backend-protocol';
import {
  type Altered,
  type Held,
  type LyingPen,
  penPriceOf,
  pinPriceOf,
  roomKey,
  sheetPriceOf,
  UNALTERED,
} from '@/cube/entities/world';
import type { PinSpot } from '@/cube/features/decor';
import type { Aim } from '@/cube/features/player';

import type { MatchesPrompt } from '../lib/matches-prompt';
import type { WorldLink } from '../lib/world-link';
import {
  handAt,
  handOver,
  holding,
  NOTHING_NEAR,
  PLAYER,
  ROOM,
} from './world-hand.test-kit';

const SHEET = { room: '20/3/4', beat: 5 };
const PEN: CarriedPen = { room: '20/5/5', kind: 'ballpoint', ink: 0x10_40_80 };

/** What the world answers: that a thing is the player's, and that it is gone. */
const GRANTED = Promise.resolve(null);
const GONE = Promise.resolve('nothing-there' as const);

/** What `holding` says of a player who has `more` besides. */
const having = (balance: number, more: Partial<Held>): Partial<WorldLink> => {
  const purse = holding(balance).purse?.() ?? null;
  return {
    isSignedIn: () => true,
    purse: () => purse && { ...purse, ...more },
  };
};

const withSheet = (balance: number) => having(balance, { sheet: SHEET });

/**
 * A player with `balance` whose every ask the world grants, by which they come
 * to have `gained`, and what they asked.
 */
function granted(
  balance: number,
  before: Partial<Held>,
  gained: Partial<Held>,
) {
  const asked: unknown[] = [];
  let more = before;
  const link: Partial<WorldLink> = {
    ...having(balance, before),
    purse: () => having(balance, more).purse?.() ?? null,
    ask: async (what) => {
      asked.push(what);
      more = { ...before, ...gained };
      return GRANTED;
    },
  };
  return { asked, link };
}

/** What `hand` says once it has looked away from all there is to take. */
async function saidAfter(link: Partial<WorldLink>, aim: Aim) {
  const said: Array<MatchesPrompt | null> = [];
  const hand = handOver(link, {
    show: (prompt) => {
      said.push(prompt);
    },
  });
  hand.press(aim, PLAYER);
  await setImmediate();
  hand.follow(PLAYER, { aim: null, target: null });
  return said.at(-1)?.line;
}

describe('worldHand by a sheet of paper', () => {
  const sheet: Aim = { at: 'sheet' };
  const price = sheetPriceOf(1);

  it('puts it in the pocket for its price, and nothing before the player', async () => {
    const { asked, link } = granted(price, {}, { sheet: SHEET });
    const { line, tag, press, jotted } = handAt(link, sheet);
    assert.deepEqual(line(), { says: 'take' });
    assert.deepEqual(tag(), { on: 'sheet', price });
    assert.equal(press(), true);
    assert.deepEqual(asked, [
      { do: 'pick', what: 'sheet', room: roomKey(ROOM) },
    ]);
    await setImmediate();
    assert.deepEqual(jotted, []);
  });

  it('says what is next: a pen, or, with one, to draw', async () => {
    const bare = granted(price, {}, { sheet: SHEET });
    assert.deepEqual(await saidAfter(bare.link, sheet), { says: 'needs-pen' });
    const armed = granted(price, { pens: [PEN] }, { sheet: SHEET });
    assert.deepEqual(await saidAfter(armed.link, sheet), { says: 'draw' });
  });

  it('says why the world refuses', async () => {
    const lost = handAt({ ...holding(price), ask: async () => GONE }, sheet);
    lost.press();
    await setImmediate();
    assert.deepEqual(lost.line(), { says: 'refused', why: 'nothing-there' });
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

describe('worldHand by a pen', () => {
  const lying: LyingPen = {
    room: ROOM,
    at: [0.5, 0.1, 0.5],
    yaw: 0,
    as: 'pen',
    ...pick(PEN, 'kind', 'ink'),
  };
  const first: LyingPen = { ...lying, isWelcome: true };
  const price = penPriceOf(1);
  const own = { ...PEN, room: roomKey(ROOM) };

  it('takes it for its price, however many the player has', async () => {
    const { asked, link } = granted(
      price,
      { pens: [PEN] },
      { pens: [PEN, own] },
    );
    const { line, tag, press } = handAt(link, { at: 'pen', pen: lying });
    assert.deepEqual(line(), { says: 'take' });
    assert.deepEqual(tag(), { on: 'pen', price });
    assert.equal(press(), true);
    assert.deepEqual(asked, [
      { do: 'pick', what: 'pen', ...pick(own, 'room') },
    ]);
    await setImmediate();
    const poor = handAt(holding(price - 1), { at: 'pen', pen: lying });
    assert.deepEqual(poor.line(), { says: 'short' });
  });

  it('has the first be a gift, and says to find paper', async () => {
    const { link } = granted(0, {}, { pens: [own] });
    const { line, tag } = handAt(link, { at: 'pen', pen: first });
    assert.deepEqual(line(), { says: 'take' });
    assert.deepEqual(tag(), { on: 'first-pen', price: 0 });
    const said = await saidAfter(link, { at: 'pen', pen: first });
    assert.deepEqual(said, { says: 'needs-sheet' });
  });

  it('is there until it is taken by anybody, or, a gift, by this player', () => {
    const known = { ...NOTHING_NEAR, penIn: () => lying };
    const penSeen = (link: Partial<WorldLink>) =>
      handOver(link, {}).around(PLAYER, known, 0).pen;
    assert.equal(penSeen({}), lying);
    const altered = { ...UNALTERED, pens: new Set([roomKey(PLAYER.pose)]) };
    assert.equal(penSeen({ altered: () => altered }), null);
    const pens = [{ ...PEN, room: roomKey(PLAYER.pose) }];
    assert.equal(penSeen(having(0, { pens })), null);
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

  it('is there in its own stall, until a drawing hangs in it', () => {
    const { u, v } = PLAYER.pose;
    const spot: PinSpot = {
      at: { u, v: v - 0.2 },
      facing: { u: 0, v: 1 },
      hungAt: 0.29,
      stall: { least: [u - 0.1, 0, v - 0.2], most: [u + 0.1, 0.46, v + 0.1] },
    };
    const known = { ...NOTHING_NEAR, pinIn: () => spot };
    const pinSeen = (drawings: Altered['drawings'], aside = 0) => {
      const altered = { ...UNALTERED, drawings };
      const hand = handOver({ altered: () => altered }, {});
      const pose = { ...PLAYER.pose, u: u + aside };
      return hand.around({ ...PLAYER, pose }, known, 0).pin;
    };
    assert.equal(pinSeen(new Map()), spot);
    // In the next stall it is as near, and out of reach.
    assert.equal(pinSeen(new Map(), 0.15), null);
    assert.equal(pinSeen(new Map([[roomKey(PLAYER.pose), 1]])), null);
  });
});
