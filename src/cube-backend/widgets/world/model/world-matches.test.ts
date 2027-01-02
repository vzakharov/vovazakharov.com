import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  FIRST_GIFT,
  MATCH_BURNS_FOR,
  MATCHBOX_HOLDS,
} from '@/cube/shared/backend-protocol';
import {
  BOX_IN_MATCHES,
  type Left,
  PORTALS,
  priceOf,
  type Room,
  roomKey,
} from '@/cube/entities/world';

import {
  BOX,
  BOX_OF_TWO,
  DEEP,
  idOf,
  inSight,
  light,
  mannequinOn,
  ownerOf,
  standing,
  strike,
  take,
} from './world.test-kit';

const ANNA = idOf(1);
const BORIS = idOf(2);

/** What `find` says lies in the room of this key, and a box of two in any other. */
const except =
  (key: string, as: Left['as'], matches: number) =>
  (room: Room): Left =>
    roomKey(room) === key ? { as, matches } : BOX_OF_TWO;

const LOOSE = '20/4/3';
const takeLoose = { do: 'take', room: LOOSE } as const;

describe('taking a find', () => {
  it('gives a matchbox to the first of two, for the price of it and its matches', async () => {
    const { signedIn } = standing();
    const [anna, boris] = [await signedIn(ANNA), await signedIn(BORIS)];
    await anna.stand(DEEP);
    await boris.stand({ ...DEEP, x: 4n });
    const answers = await Promise.all([anna.ask(take), boris.ask(take)]);
    assert.deepEqual(new Set(answers), new Set(['nothing-there', null]));
    const [taker, other] = answers[0] === null ? [anna, boris] : [boris, anna];
    assert.equal(
      taker.balance(),
      FIRST_GIFT - priceOf('find', 20, BOX_IN_MATCHES + 2),
    );
    assert.deepEqual(taker.matchboxes(), [{ room: BOX, matches: 2 }]);
    assert.equal(other.balance(), FIRST_GIFT);
    assert.equal(await taker.ask({ ...take, room: LOOSE }), null);
    assert.deepEqual(taker.matchboxes(), [
      { room: BOX, matches: 2 },
      { room: LOOSE, matches: 2 },
    ]);
  });

  it('puts loose matches in the first box with room, and in none a player has not', async () => {
    const { signedIn } = standing({ finds: except(LOOSE, 'matches', 3) });
    const anna = await signedIn(ANNA);
    await anna.stand(DEEP);
    const seen = anna.told.length;
    assert.equal(await anna.ask(takeLoose), 'no-box');
    assert.equal(anna.told.length, seen + 1, 'told of nothing but the answer');
    assert.equal(anna.balance(), FIRST_GIFT);
    await anna.ask(take);
    await anna.ask({ ...take, room: '20/3/4' });
    assert.equal(await anna.ask(takeLoose), null);
    assert.deepEqual(anna.matchboxes(), [
      { room: BOX, matches: 5 },
      { room: '20/3/4', matches: 2 },
    ]);
    assert.equal(await anna.ask(takeLoose), 'nothing-there');
  });

  it('charges only for the matches that fit, and spends the find whole', async () => {
    const { signedIn } = standing({
      finds: (room) =>
        room.x === 4n
          ? { as: 'matches', matches: 3 }
          : { as: 'matchbox', matches: MATCHBOX_HOLDS - 1 },
    });
    const anna = await signedIn(ANNA);
    await anna.stand(DEEP);
    await anna.ask(take);
    const before = anna.balance() ?? 0;
    assert.equal(await anna.ask(takeLoose), null);
    assert.equal(anna.balance(), before - priceOf('find', 20, 1));
    const full = [{ room: BOX, matches: MATCHBOX_HOLDS }];
    assert.deepEqual(anna.matchboxes(), full);
    await anna.stand({ ...DEEP, x: 4n, y: 4n });
    const [paid, seen] = [anna.balance(), anna.told.length];
    assert.equal(await anna.ask({ ...takeLoose, room: '20/4/4' }), 'full');
    assert.equal(anna.told.length, seen + 1);
    assert.deepEqual([anna.balance(), anna.matchboxes()], [paid, full]);
  });

  it('leaves the find to others where its taker is short', async () => {
    const { signedIn } = standing();
    const anna = await signedIn(ANNA);
    const dear: Room = { n: 6, x: 3n, y: 3n };
    await anna.stand(dear);
    assert.ok(priceOf('find', 6, BOX_IN_MATCHES + 2) > FIRST_GIFT);
    assert.equal(await anna.ask({ ...take, room: '6/3/3' }), 'short');
    assert.deepEqual(anna.matchboxes(), []);
    await anna.ask({
      do: 'free',
      count: priceOf('find', 6, BOX_IN_MATCHES + 2),
    });
    assert.equal(await anna.ask({ ...take, room: '6/3/3' }), null);
  });
});

const welcoming = () =>
  standing({
    finds: ({ n }) =>
      n === 2
        ? { as: 'matchbox', matches: 1, isWelcome: true }
        : { as: 'matches', matches: 1 },
  });

describe('taking the welcome matchbox', () => {
  const FIRST: Room = { n: 2, x: 0n, y: 1n };
  const gift = { do: 'take', room: '2/0/1' } as const;

  it('gives each player one of their own, for nothing, once', async () => {
    const { signedIn, entries } = welcoming();
    const welcomed = async (id: string): Promise<void> => {
      const player = await signedIn(id);
      assert.equal(await player.ask(gift), 'too-far');
      await player.stand(FIRST);
      assert.equal(await player.ask(gift), null);
      assert.equal(player.balance(), FIRST_GIFT);
      assert.deepEqual(player.matchboxes(), [{ room: '2/0/1', matches: 1 }]);
      assert.equal(await player.ask(gift), 'nothing-there');
      await player.ask({ do: 'strike', box: '2/0/1' });
      assert.equal(await player.ask(gift), 'nothing-there', 'empty, still had');
      assert.deepEqual(player.matchboxes(), [{ room: '2/0/1', matches: 0 }]);
    };
    await welcomed(ANNA);
    await welcomed(BORIS);
    assert.ok(entries().every(({ about }) => about === 'player'));
  });

  it('is still had once the object has woken anew, and holds loose matches', async () => {
    const { signedIn, restart } = welcoming();
    const anna = await signedIn(ANNA);
    await anna.stand(FIRST);
    await anna.ask(gift);
    restart();
    const again = await signedIn(ANNA);
    await again.stand(FIRST);
    assert.equal(await again.ask(gift), 'nothing-there');
    await again.stand(DEEP);
    assert.equal(await again.ask(take), null);
    assert.deepEqual(again.matchboxes(), [{ room: '2/0/1', matches: 2 }]);
  });
});

describe('striking a match', () => {
  it('spends one of the box named, wherever the player is, and never the box', async () => {
    const { signedIn } = standing();
    const [anna, boris] = [await signedIn(ANNA), await signedIn(BORIS)];
    assert.equal(await anna.ask(strike), 'no-box');
    await anna.stand(DEEP);
    await anna.ask(take);
    await anna.ask({ ...take, room: LOOSE });
    await anna.stand({ n: 2, x: 1n, y: 1n });
    assert.equal(await anna.ask(strike), null);
    assert.equal(await anna.ask(strike), null);
    const left = [
      { room: BOX, matches: 0 },
      { room: LOOSE, matches: 2 },
    ];
    assert.deepEqual(anna.matchboxes(), left);
    assert.equal(await anna.ask(strike), 'empty');
    assert.deepEqual(anna.matchboxes(), left);
    assert.equal(await boris.ask(strike), 'no-box');
  });

  it('is told to the beings by when it burns out, whichever box it is of', async () => {
    const { signedIn, being, clock } = standing();
    const anna = await signedIn(ANNA);
    await anna.stand(DEEP);
    const burnsUntil = (): number | undefined => {
      let until: number | undefined;
      being((reach) => {
        until = reach.burnsUntil(ANNA);
      });
      return until;
    };
    assert.equal(burnsUntil(), 0);
    const strikes = async (room: string): Promise<void> => {
      clock.now += 60_000;
      await anna.ask({ ...take, room });
      await anna.ask({ do: 'strike', box: room });
      assert.equal(burnsUntil(), clock.now + 1000 * MATCH_BURNS_FOR);
    };
    await strikes(BOX);
    await strikes(LOOSE);
  });

  it('shows on the body of whoever struck it by the moment the beings fear it from, and only where it was', async () => {
    const { signedIn, clock } = standing();
    const [anna, boris] = [await signedIn(ANNA), await signedIn(BORIS)];
    await boris.watch(DEEP);
    await anna.stand(DEEP);
    const struckSeen = () =>
      [...inSight(boris).values()].map(({ struck }) => struck);
    await anna.ask(strike);
    assert.deepEqual(struckSeen(), [undefined], 'no box to strike it on');
    await anna.ask(take);
    clock.now += 60_000;
    await anna.ask(strike);
    const at = clock.now;
    assert.deepEqual(struckSeen(), [at]);
    clock.now += 1000;
    await anna.stand({ ...DEEP });
    assert.deepEqual(struckSeen(), [at]);
    // The figure a player leaves behind holds nothing.
    anna.close();
    assert.deepEqual(struckSeen(), [undefined]);
  });
});

describe('setting a mannequin alight', () => {
  it('takes a burning match, the fine and a mannequin, and hands it to the beings', async () => {
    const { signedIn, clock, ignited } = standing();
    const { room, at, beat } = await mannequinOn(20);
    clock.now = at;
    const [anna, boris] = [await signedIn(ANNA), await signedIn(BORIS)];
    assert.equal(await anna.ask(light), 'too-far');
    await anna.stand(room);
    await boris.stand(room);
    assert.equal(await anna.ask({ ...light, room: LOOSE }), 'nothing-there');
    await anna.ask(take);
    assert.equal(await anna.ask(light), 'no-match');
    await anna.ask(strike);
    // The match burns in one player's hand, and came out of one box.
    assert.equal(await boris.ask(light), 'no-match');
    assert.equal(await anna.ask({ ...light, box: LOOSE }), 'no-match');
    assert.equal(await anna.ask(light), null);
    assert.equal(
      anna.balance(),
      FIRST_GIFT -
        priceOf('find', 20, BOX_IN_MATCHES + 2) -
        priceOf('mannequin', 20),
    );
    const [lit] = ignited;
    assert.ok(lit !== undefined);
    assert.equal(lit.by, ANNA);
    assert.equal(lit.beat, beat);
    assert.equal(await anna.ask(light), 'nothing-there');
    assert.equal(ignited.length, 1);
  });

  it('takes a fine for each of two lit by the last match of a box, and none it cannot have', async () => {
    const world = standing({ finds: () => ({ as: 'matchbox', matches: 1 }) });
    const { being, ignited } = world;
    const { room, beat } = await mannequinOn(20);
    const stands = (): void => {
      being(({ settle }) => {
        settle(room, beat);
      });
    };
    stands();
    const anna = await ownerOf(
      world,
      ANNA,
      priceOf('find', 20, BOX_IN_MATCHES + 1) + 2 * priceOf('mannequin', 20),
    );
    await anna.stand(room);
    await anna.ask(take);
    await anna.ask(strike);
    assert.equal(await anna.ask(light), null);
    stands();
    assert.equal(await anna.ask(light), null);
    stands();
    assert.equal(anna.balance(), 0);
    assert.equal(await anna.ask(light), 'short');
    assert.equal(ignited.length, 2);
  });

  it('is refused above the first floor with portals, where one stands all the same', async () => {
    const { signedIn, clock, ignited } = standing();
    const { room, at } = await mannequinOn(PORTALS.first - 1);
    clock.now = at;
    const anna = await signedIn(ANNA);
    await anna.stand(DEEP);
    await anna.ask(take);
    await anna.ask(strike);
    const left = anna.balance();
    await anna.stand(room);
    const asked = { ...light, room: roomKey(room) };
    assert.equal(await anna.ask(asked), 'nothing-there');
    assert.equal(ignited.length, 0);
    assert.equal(anna.balance(), left);
  });

  it('is too late once the match has burnt out', async () => {
    const { signedIn, being, clock } = standing();
    const { room, beat } = await mannequinOn(20);
    being(({ settle }) => {
      settle(room, beat);
    });
    const anna = await signedIn(ANNA);
    await anna.stand(room);
    await anna.ask(take);
    await anna.ask(strike);
    // Five seconds of grace for the wire, and a millisecond over them.
    clock.now += (MATCH_BURNS_FOR + 5) * 1000 + 1;
    assert.equal(await anna.ask(light), 'no-match');
    clock.now -= 1;
    assert.equal(await anna.ask(light), null);
  });
});
