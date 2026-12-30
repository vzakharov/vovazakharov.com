import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { setImmediate } from 'node:timers/promises';

import { pick } from '@/kernel/shared/lib/collections';

import type { CarriedPen, Drawing } from '@/cube/shared/backend-protocol';
import { type Altered, type Held, UNALTERED } from '@/cube/entities/ledger';
import {
  type LooseSheet,
  type LyingPen,
  priceOf,
  roomKey,
  type Takeable,
} from '@/cube/entities/world';
import type { PinSpot } from '@/cube/features/decor';
import { boxed } from '@/cube/features/decor/index.test-only';
import type { WorldLink } from '@/cube/features/link';
import type { Aim, Player } from '@/cube/features/player';

import type { Charge, MatchesPrompt } from '../../../matches';
import {
  AT_NOTHING,
  DEEP,
  handAt,
  handOver,
  holding,
  LYING,
  NOTHING_NEAR,
  owing,
  PLAYER,
  reachingFor,
  ROOM,
  TAX,
} from './world-hand.test-kit';

const SHEET = { room: '20/3/4', beat: 5 };
const PEN: CarriedPen = { room: '20/5/5', kind: 'ballpoint', ink: 0x10_40_80 };

const DRAWN: Drawing = [{ ...pick(PEN, 'kind', 'ink'), points: [1, 2, 3, 4] }];
const PUT = { sheet: SHEET, strokes: DRAWN };

/** The player holding its sheet to a wall. */
const PINNING: Player = {
  ...PLAYER,
  act: {
    act: 'pinning',
    stage: 'touching',
    actFor: 0,
    yaw: 0,
    elevation: 0,
    aim: { yaw: 0, elevation: 0 },
    to: [0.5, 0.29, 0],
    faceward: [0, 0, 1],
    isDone: false,
  },
};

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

const withSheet = (balance: number) => having(balance, { sheets: [SHEET] });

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

/**
 * What a hand that has reached `find` says of it, once it is told of it and
 * looks away from all else there is to take, and the world it then sees.
 */
async function taken(link: Partial<WorldLink>, find: Takeable) {
  const said: Array<MatchesPrompt | null> = [];
  const hand = handOver(link, {
    show: (prompt) => {
      said.push(prompt);
    },
  });
  hand.follow(reachingFor(find), AT_NOTHING);
  await setImmediate();
  hand.follow(PLAYER, AT_NOTHING);
  return { line: said.at(-1)?.line, altered: hand.altered() };
}

/** The tag at `aim` of a player who owes a tax, over what `link` says of the rest. */
function owingAt(link: Partial<WorldLink>, aim: Aim) {
  const { line, tag } = handAt(owing(link), aim);
  line();
  return tag();
}

/** Asserts that the tag at `aim` has the tax beside `price`, unless the purse runs to the price alone. */
function saysTax(aim: Aim, on: Charge['on'], price: number): void {
  const both = price + TAX;
  const tag = { on, price, tax: TAX };
  assert.deepEqual(owingAt(withSheet(both), aim), tag);
  assert.deepEqual(owingAt(withSheet(both - 1), aim), { ...tag, tax: null });
}

/** Asserts that the tag at `aim` says nothing of a tax beside `price`, which is too much for one. */
function waivesTax(aim: Aim, on: Charge['on'], price: number): void {
  const tag = owingAt(withSheet(price + TAX), aim);
  assert.deepEqual(tag, { on, price, tax: null });
}

describe('worldHand by a sheet of paper', () => {
  const find: LooseSheet = { ...LYING, as: 'haunted-sheet', beat: 5 };
  const sheet: Aim = { at: 'find', find };
  const price = priceOf('haunted-sheet', 1);

  it('offers it for its price, and puts nothing before the player', () => {
    const { line, tag, press, jotted } = handAt(holding(price), sheet);
    assert.deepEqual(line(), { says: 'take' });
    assert.deepEqual(tag(), { on: 'haunted-sheet', price, tax: null });
    assert.equal(press(), true);
    assert.deepEqual(jotted, []);
  });

  it('says the tax its taking takes as well, unless it is dear itself', () => {
    const deep: Aim = { at: 'find', find: { ...find, room: DEEP } };
    saysTax(deep, 'haunted-sheet', priceOf('haunted-sheet', DEEP.n));
    waivesTax(sheet, 'haunted-sheet', price);
  });

  it('asks for it, and has it gone from the floor before the world says so', async () => {
    const { asked, link } = granted(price, {}, { sheets: [SHEET] });
    const { altered } = await taken(link, find);
    assert.deepEqual(asked, [
      { do: 'pick', what: 'haunted-sheet', room: roomKey(ROOM) },
    ]);
    assert.equal(altered.sheets.get(roomKey(ROOM)), find.beat);
    const since = new Map([[roomKey(ROOM), find.beat + 1]]);
    const world = { ...UNALTERED, sheets: since };
    const later = await taken({ ...link, altered: () => world }, find);
    assert.equal(later.altered.sheets.get(roomKey(ROOM)), find.beat + 1);
  });

  it('says what is next: a pen, or, with one, to draw', async () => {
    const bare = granted(price, {}, { sheets: [SHEET] });
    const { line } = await taken(bare.link, find);
    assert.deepEqual(line, { says: 'needs-pen' });
    const armed = granted(price, { pens: [PEN] }, { sheets: [SHEET] });
    const next = await taken(armed.link, find);
    assert.deepEqual(next.line, { says: 'draw' });
  });

  it('says why the world refuses, and leaves it where it was', async () => {
    const link = { ...holding(price), ask: async () => GONE };
    const { line, altered } = await taken(link, find);
    assert.deepEqual(line, { says: 'refused', why: 'nothing-there' });
    assert.equal(altered.sheets.size, 0);
  });

  it('is for whoever has its price, however many they hold, and out of reach to one short of it', () => {
    const poor = handAt(holding(price - 1), sheet);
    assert.deepEqual(poor.line(), { says: 'short' });
    assert.equal(poor.press(), false);
    const laden = handAt(withSheet(price), sheet);
    assert.deepEqual(laden.line(), { says: 'take' });
    assert.equal(laden.press(), true);
  });
});

describe('worldHand by a pen', () => {
  const lying: LyingPen = { ...LYING, as: 'pen', ...pick(PEN, 'kind', 'ink') };
  const first: LyingPen = { ...lying, isWelcome: true };
  const price = priceOf('pen', 1);
  const own = { ...PEN, room: roomKey(ROOM) };

  it('takes it for its price, however many the player has', async () => {
    const { asked, link } = granted(
      price,
      { pens: [PEN] },
      { pens: [PEN, own] },
    );
    const { line, tag, press } = handAt(link, { at: 'find', find: lying });
    assert.deepEqual(line(), { says: 'take' });
    assert.deepEqual(tag(), { on: 'ballpoint', price, tax: null });
    assert.equal(press(), true);
    const { altered } = await taken(link, lying);
    assert.deepEqual(asked, [
      { do: 'pick', what: 'pen', ...pick(own, 'room') },
    ]);
    assert.ok(altered.pens.has(own.room));
    const poor = handAt(holding(price - 1), { at: 'find', find: lying });
    assert.deepEqual(poor.line(), { says: 'short' });
  });

  it('has the first be a gift, and says to find paper', async () => {
    const { link } = granted(0, {}, { pens: [own] });
    const { line, tag } = handAt(link, { at: 'find', find: first });
    assert.deepEqual(line(), { says: 'take' });
    assert.deepEqual(tag(), { on: 'first-pen', price: 0, tax: null });
    const next = await taken(link, first);
    assert.deepEqual(next.line, { says: 'needs-sheet' });
  });

  it('says the tax its taking takes as well, a gift’s too, unless it is dear itself', () => {
    const deep: Aim = { at: 'find', find: { ...lying, room: DEEP } };
    saysTax(deep, 'ballpoint', priceOf('pen', DEEP.n));
    waivesTax({ at: 'find', find: lying }, 'ballpoint', price);
    saysTax({ at: 'find', find: first }, 'first-pen', 0);
  });

  it('is there until it is taken by anybody, or, a gift, by this player', () => {
    const known = { ...NOTHING_NEAR, penIn: () => lying };
    const seen = (link: Partial<WorldLink>) =>
      handOver(link, {}).around(PLAYER, known, 0).finds;
    assert.deepEqual(seen({}), [lying]);
    const altered = { ...UNALTERED, pens: new Set([roomKey(PLAYER.pose)]) };
    assert.deepEqual(seen({ altered: () => altered }), []);
    const pens = [{ ...PEN, room: roomKey(PLAYER.pose) }];
    assert.deepEqual(seen(having(0, { pens })), []);
  });
});

describe('worldHand by the place for a drawing', () => {
  const pin: Aim = { at: 'pin' };
  const price = priceOf('drawing', 1);

  it('has the sheet put before the player, to pin there, and charges nothing itself', () => {
    const { line, tag, press, jotted } = handAt(
      { ...withSheet(price), ask: () => assert.fail('asked the world') },
      pin,
    );
    assert.deepEqual(line(), { says: 'pin' });
    assert.deepEqual(tag(), { on: 'pin', price, tax: null });
    assert.equal(press(), true);
    assert.deepEqual(jotted, [ROOM]);
  });

  it('says there is nothing to pin to a player with no sheet, and what one costs to pin', () => {
    const { line, tag, press } = handAt(holding(price), pin);
    assert.deepEqual(line(), { says: 'refused', why: 'no-sheet' });
    assert.deepEqual(tag(), { on: 'pin', price, tax: null });
    assert.equal(press(), false);
  });

  it('says nothing of a tax, which so dear a thing has waived', () => {
    waivesTax(pin, 'pin', price);
  });

  it('takes nothing for the sheet of a cubon, where a drawing costs the least, and has it nowhere else', () => {
    const gift = having(0, { sheets: [{ ...SHEET, cubon: '1f3a5c7e' }] });
    const tag = { on: 'cubon', price: 0, tax: null } as const;
    const pose = { ...PLAYER.pose, n: 20 };
    const deep = handAt(gift, pin, { ...PLAYER, pose });
    assert.deepEqual(deep.line(), { says: 'pin' });
    assert.deepEqual(deep.tag(), tag);
    assert.equal(deep.press(), true);
    const high = handAt(gift, pin);
    assert.deepEqual(high.line(), { says: 'refused', why: 'too-high' });
    assert.deepEqual(high.tag(), tag);
    assert.equal(high.press(), false);
  });

  it('asks once for what is drawn to be pinned, and hangs it when it is', async () => {
    const asked: unknown[] = [];
    const hung: unknown[] = [];
    const answers = [GRANTED, GONE];
    const said: Array<MatchesPrompt | null> = [];
    const hand = handOver(
      {
        ...withSheet(price),
        ask: async (what) => {
          asked.push(what);
          return answers.shift() ?? null;
        },
      },
      {
        show: (prompt) => {
          said.push(prompt);
        },
        drawn: () => PUT,
        hang: (room, { sheet, strokes }) => {
          hung.push([room, sheet, strokes]);
        },
      },
    );
    const room = roomKey(ROOM);
    const press = async () => {
      hand.follow(PINNING, AT_NOTHING);
      hand.follow(PINNING, AT_NOTHING);
      await setImmediate();
      const { told } = hand.heard(PINNING);
      hand.follow(PLAYER, AT_NOTHING);
      return told;
    };
    assert.equal(await press(), 'done');
    const licence = 'CC0-1.0';
    assert.deepEqual(asked, [{ do: 'pin', room, licence, ...PUT }]);
    assert.deepEqual(hung, [[room, SHEET, DRAWN]]);
    assert.equal(await press(), 'refused');
    assert.equal(hung.length, 1);
    assert.deepEqual(said.at(-1)?.line, {
      says: 'refused',
      why: 'nothing-there',
    });
  });

  it('is there in its own stall, until a drawing hangs in it', () => {
    const { u, v } = PLAYER.pose;
    const spot: PinSpot = {
      at: { u, v: v - 0.2 },
      facing: { u: 0, v: 1 },
      hungAt: 0.29,
      stall: boxed([u - 0.1, 0, v - 0.2], [u + 0.1, 0.46, v + 0.1]),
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
    const hidden = { pinnedAt: 1, fate: 'hidden' } as const;
    assert.equal(pinSeen(new Map([[roomKey(PLAYER.pose), hidden]])), null);
  });
});
