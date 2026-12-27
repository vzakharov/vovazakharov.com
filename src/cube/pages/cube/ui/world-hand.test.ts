import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { setImmediate } from 'node:timers/promises';

import { MATCHBOX_HOLDS } from '@/cube/shared/backend-protocol';
import {
  BOX_IN_MATCHES,
  type Find,
  ownPen,
  priceOf,
  roomKey,
  type Vec3,
} from '@/cube/entities/world';
import type { WorldLink } from '@/cube/features/link';
import type { Aim, Player } from '@/cube/features/player';

import type { MatchesPrompt } from '../lib/matches-prompt';
import {
  AT_NOTHING,
  handAt,
  handOver,
  holding,
  lies,
  LYING,
  NOTHING_NEAR,
  PLAYER,
  reachingFor,
  RICH,
  ROOM,
} from './world-hand.test-kit';

/** `handAt` a matchbox of two, unless `aim` is at anything else. */
const atMatches = (link: Partial<WorldLink>, aim = lies('matchbox', 2)) =>
  handAt(link, aim);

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
    const rich = atMatches(holding(priceOf('find', 1, BOX_IN_MATCHES + 2)));
    assert.deepEqual(rich.line(), { says: 'take' });
    assert.equal(rich.press(), true);
    const poor = atMatches(holding(priceOf('find', 1, BOX_IN_MATCHES + 2) - 1));
    assert.deepEqual(poor.line(), { says: 'short' });
    assert.equal(poor.press(), false);
    assert.equal(rich.asked() + poor.asked(), 0);
  });

  it('prices a loose match that fits, and says why where none does', () => {
    const loose = lies('matches', 1);
    const fits = atMatches(
      holding(RICH, MATCHBOX_HOLDS, MATCHBOX_HOLDS - 2),
      loose,
    );
    assert.deepEqual(fits.line(), { says: 'take' });
    assert.deepEqual(fits.tag(), {
      on: 'match',
<<<<<<< HEAD
      price: matchesPriceOf(1, 1),
      tax: null,
=======
      price: priceOf('find', 1, 1),
>>>>>>> origin/main
    });
    for (const [held, why] of [
      [[], 'no-box'],
      [[MATCHBOX_HOLDS, MATCHBOX_HOLDS], 'full'],
    ] as const) {
      const none = atMatches(holding(RICH, ...held), loose);
      assert.deepEqual(none.line(), { says: 'refused', why });
      assert.equal(none.press(), false);
    }
  });

  it('asks for a find from the press on, by the room it lies in, and offers it no more', async () => {
    const answer = Promise.withResolvers<null>();
    const asked: unknown[] = [];
    const hand = handOver(
      {
        ...holding(RICH),
        ask: async (what) => {
          asked.push(what);
          return answer.promise;
        },
      },
      {
        show: (prompt) => {
          assert.equal(prompt, null);
        },
      },
    );
    const find: Find = { ...LYING, as: 'matchbox', matches: 2 };
    const known = { ...NOTHING_NEAR, lyingIn: () => find };
    const lying = () => hand.around(PLAYER, known, 0).finds;
    assert.deepEqual(lying(), [find]);
    const taking: Player = {
      ...reachingFor(find),
      pose: { ...PLAYER.pose, x: 1n },
    };
    hand.follow(taking, AT_NOTHING);
    hand.follow(taking, AT_NOTHING);
    assert.deepEqual(asked, [{ do: 'take', room: roomKey(ROOM) }]);
    assert.deepEqual(lying(), []);
    assert.equal(hand.heard(taking).told, null);
    answer.resolve(null);
    await setImmediate();
    assert.equal(hand.heard(taking).told, 'done');
    assert.deepEqual(lying(), []);
  });
});

type InHand = NonNullable<Player['match']>;

/** A match held up. */
const FRESH: InHand = {
  box: '9/0/1',
  next: null,
  state: 'fresh',
  stateFor: 1,
  caughtFor: 0,
  burnt: 0,
  flickedFor: null,
  handsUp: 1,
  away: false,
  isEager: false,
  viewing: null,
  guest: null,
};

/** Where a mannequin's chest is in its room. */
const CHEST: Vec3 = [0.5, 0.2, 0.5];

/** A hand over what `link` says, and all it shows. */
function handOf(link: Partial<WorldLink>) {
  const prompts: Array<MatchesPrompt | null> = [];
  const hand = handOver(link, {
    show: (prompt) => {
      prompts.push(prompt);
    },
  });
  return { hand, prompts };
}

/** What a hand with a fresh match shows at `target`, over what `link` says. */
const shownWith = (link: Partial<WorldLink>, target: Vec3 | null) => {
  const { hand, prompts } = handOf(link);
  hand.follow({ ...PLAYER, match: FRESH }, { aim: null, target });
  return prompts.at(-1);
};

/** The line a hand shows with a match `over` a fresh one held up in it, at `aim`. */
const lineWith = (
  over: Partial<InHand>,
  aim: Aim | null = null,
  target: Vec3 | null = null,
) => {
  const { hand, prompts } = handOf(holding(0, 3, 0));
  const match = { ...FRESH, ...over };
  const player = { ...PLAYER, match };
  hand.follow(player, { aim, target });
  return prompts.at(-1)?.line ?? null;
};

describe('worldHand by the welcome matchbox', () => {
  const welcome: Aim = {
    at: 'find',
    find: { ...LYING, as: 'matchbox', matches: 1, isWelcome: true },
  };

  it('is a gift, to a player with no cubles too', () => {
    const { line, tag, press } = atMatches(holding(0), welcome);
    assert.deepEqual(line(), { says: 'take' });
    assert.deepEqual(tag(), { on: 'welcome', price: 0, tax: null });
    assert.equal(press(), true);
  });

  it('asks for an account at the press', () => {
    const { press, asked } = atMatches({}, welcome);
    assert.equal(press(), false);
    assert.equal(asked(), 1);
  });

  it('is gone from its room for whoever has a box from there, and no one else', () => {
    assert.equal(handOver({}, {}).altered().taken.has('9/0/0'), false);
    const theirs = handOver(holding(0, 1), {});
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

  it('is spoken of no more once it is not there: in a new walk or outdoors', () => {
    // The page is shown it still, by the hand of the walk before.
    const anew = handOf(holding(0, 3));
    anew.hand.follow(PLAYER, AT_NOTHING);
    assert.deepEqual(anew.prompts, [null]);

    const { hand, prompts } = handOf(holding(0, 3));
    const player = { ...PLAYER, match: FRESH };
    hand.follow(player, AT_NOTHING);
    hand.rest();
    hand.rest();
    hand.follow(player, AT_NOTHING);
    const says = prompts.map((prompt) => prompt?.line?.says ?? null);
    assert.deepEqual(says, ['strike', null, 'strike']);
  });

  it('says how to set a mannequin alight, or that it costs more than there is', () => {
    assert.deepEqual(lineWith({}, null, CHEST), { says: 'short' });
    assert.deepEqual(lineWith({ state: 'lit' }, null, CHEST), {
      says: 'short',
    });
    const { hand, prompts } = handOf(holding(priceOf('mannequin', 1), 3));
    const player = { ...PLAYER, match: FRESH };
    assert.equal(hand.fire(CHEST, player), true);
    assert.equal(hand.fire(null, player), true);
    hand.follow(player, { aim: null, target: CHEST });
    assert.deepEqual(prompts.at(-1), {
      line: { says: 'light' },
<<<<<<< HEAD
      tag: { on: 'arson', price: fineOf(1), tax: null },
    });
    const poor = handOf(holding(fineOf(1) - 1, 3)).hand;
    assert.equal(poor.fire(CHEST, player), false);
=======
      tag: { on: 'arson', price: priceOf('mannequin', 1) },
    });
    const poor = handOf(holding(priceOf('mannequin', 1) - 1, 3)).hand;
    assert.equal(poor.fire(chest, player), false);
>>>>>>> origin/main
  });

  it('takes out the box of a key, passing the empties by', () => {
    const { hand } = handOf(holding(0, 3, 0, 7));
    hand.slot(2, null);
    assert.deepEqual(hand.heard(PLAYER).match, { box: '9/0/2' });
    hand.slot(3, null);
    assert.equal(hand.heard(PLAYER).match, null);
    // The box in the hands keeps its key while the last of its matches burns.
    hand.slot(2, { ...FRESH, state: 'lit' });
    assert.deepEqual(hand.heard(PLAYER).match, { box: '9/0/1' });
  });

  it('has a pen looked at once, whatever a matchbox is ordered to do', () => {
    const { hand } = handOf(holding(0, 3));
    const pen = { room: '9/1/1', kind: 'crayon', ink: 0x10_40_80 } as const;
    hand.order({ pen });
    hand.order('away');
    const { match, penSeen } = hand.heard(PLAYER);
    assert.equal(match, 'away');
    assert.deepEqual(penSeen, ownPen(pen));
    assert.equal(hand.heard(PLAYER).penSeen, null);
  });

  it('tells the hands how many are left in their box, and what comes after it', () => {
    const { hand } = handOf(holding(0, 3, 0, 7));
    const heardWith = (box: string) => {
      const { left, successor } = hand.heard({
        ...PLAYER,
        match: { ...FRESH, box },
      });
      return { left, successor };
    };
    assert.deepEqual(heardWith('9/0/0'), { left: 3, successor: '9/0/2' });
    assert.deepEqual(heardWith('9/0/1'), { left: 0, successor: '9/0/2' });
    assert.deepEqual(heardWith('9/0/2'), { left: 7, successor: '9/0/0' });
    assert.equal(heardWith('8/0/0').left, null);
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

describe('worldHand of a player who owes a tax', () => {
  const TAX = 20;
  const owing = (balance: number, ...counts: number[]) => ({
    ...holding(balance, ...counts),
    owed: () => ({ price: TAX }),
  });

  it('says it with the price of what is in reach, unless the purse runs to the price alone', () => {
    const price = matchboxPriceOf(1, 2);
    const taxOf = (balance: number) => {
      const { line, tag, press } = atMatches(owing(balance));
      assert.deepEqual(line(), { says: 'take' });
      assert.equal(press(), true);
      return tag();
    };
    const on = 'matchbox';
    assert.deepEqual(taxOf(price + TAX), { on, price, tax: TAX });
    assert.deepEqual(taxOf(price + TAX - 1), { on, price, tax: null });
  });

  it('says it of a match to strike, which is otherwise free', () => {
    const says = 'strike';
    assert.deepEqual(shownWith(owing(TAX, 0, 3), null), {
      line: { says, key: '1' },
      tag: { on: says, price: 0, tax: TAX },
    });
    for (const free of [owing(TAX - 1, 0, 3), holding(TAX, 0, 3)]) {
      assert.equal(shownWith(free, null)?.tag, null);
    }
  });

  it('has it paid before the fine, by the match struck for it', () => {
    const fine = { on: 'arson', price: fineOf(1), tax: TAX };
    assert.deepEqual(shownWith(owing(fineOf(1) + TAX, 3), CHEST), {
      line: { says: 'light' },
      tag: fine,
    });
    assert.deepEqual(shownWith(owing(fineOf(1) + TAX - 1, 3), CHEST), {
      line: { says: 'short' },
      tag: fine,
    });
  });
});
