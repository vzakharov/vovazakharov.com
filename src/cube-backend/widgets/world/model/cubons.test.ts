import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { claimIn, claimText } from '@/cube/shared/backend-protocol';

import {
  ANNA,
  BORIS,
  CUBON,
  granted,
  ID,
  OTHER_ID,
  shared,
  VERA,
} from './cubons.test-kit';
import { DEEP, standing } from './world.test-kit';

const claim = (text: string) => ({ do: 'claim', claim: text }) as const;

describe('granting cubons', () => {
  it('puts them in the pocket of a player who has ever signed in, and tells them', async () => {
    const { world, anna } = await granted(ID, OTHER_ID);
    const both = [CUBON, { id: OTHER_ID, passed: 0 }];
    assert.deepEqual(anna.cubons(), both);
    world.restart();
    assert.deepEqual((await world.signedIn(ANNA)).cubons(), both);
  });

  it('gives nothing to a stranger', () => {
    const { grant, entries } = standing();
    assert.equal(grant({ to: ANNA, cubons: [ID] }), 'stranger');
    assert.deepEqual(entries(), []);
  });

  it('gives none of them where one was granted before, wherever that is now', async () => {
    const { world, anna } = await granted();
    const boris = await world.signedIn(BORIS);
    assert.equal(world.grant({ to: BORIS, cubons: [OTHER_ID, ID] }), 'twice');
    assert.equal(boris.cubons(), undefined);
    assert.equal(await anna.ask({ do: 'redeem', cubon: ID }), null);
    assert.equal(world.grant({ to: ANNA, cubons: [ID] }), 'twice');
    assert.equal(world.grant({ to: BORIS, cubons: [OTHER_ID] }), null);
  });
});

describe('sharing a cubon', () => {
  it('leaves it with its giver, for whom the link does nothing', async () => {
    const { world, anna } = await granted();
    const link = await shared(anna);
    assert.deepEqual(await world.claimable(link), { isGood: true });
    assert.equal(await anna.ask(claim(link)), 'own-cubon');
    assert.deepEqual(anna.cubons(), [CUBON]);
    assert.equal(await shared(anna), link);
  });

  it('is for whoever holds it', async () => {
    const { world, anna } = await granted();
    const boris = await world.signedIn(BORIS);
    const order = { do: 'share', cubon: CUBON } as const;
    assert.equal(await boris.ask(order), 'no-cubon');
    const never = { ...CUBON, passed: 1 };
    assert.equal(await anna.ask({ ...order, cubon: never }), 'no-cubon');
    const answers = [...anna.news('answer'), ...boris.news('answer')];
    assert.ok(answers.every((answer) => answer.claim === undefined));
  });
});

const mark = (isShared: boolean, cubon = ID) =>
  ({ do: 'mark', cubon, isShared }) as const;
const redeem = { do: 'redeem', cubon: ID } as const;

describe('marking a cubon as shared', () => {
  it('keeps it where it is and from being redeemed, until its player takes that back', async () => {
    const { world, anna } = await granted(ID, OTHER_ID);
    const other = { id: OTHER_ID, passed: 0 };
    assert.equal(await anna.ask(mark(true)), null);
    assert.deepEqual(anna.cubons(), [{ ...CUBON, isShared: true }, other]);
    world.restart();
    const back = await world.signedIn(ANNA);
    assert.equal(await back.ask(redeem), 'shared-cubon');
    assert.deepEqual(back.sheets() ?? [], []);
    assert.equal(await back.ask(mark(false)), null);
    assert.deepEqual(back.cubons(), [CUBON, other]);
    assert.equal(await back.ask(redeem), null);
  });

  it('writes nothing that is so already', async () => {
    const { world, anna } = await granted();
    const says = async (isShared: boolean) => {
      assert.equal(await anna.ask(mark(isShared)), null);
      return world.entries();
    };
    const before = world.entries();
    assert.deepEqual(await says(false), before);
    const marked = await says(true);
    assert.notDeepEqual(marked, before);
    assert.deepEqual(await says(true), marked);
  });

  it('leaves its links good, and is gone with whoever takes it', async () => {
    const { world, anna } = await granted();
    const boris = await world.signedIn(BORIS);
    const before = await shared(anna);
    assert.equal(await anna.ask(mark(true)), null);
    assert.equal(await shared(anna), before);
    assert.deepEqual(await world.claimable(before), { isGood: true });
    assert.equal(await boris.ask(claim(before)), null);
    assert.deepEqual(anna.cubons(), []);
    assert.deepEqual(boris.cubons(), [{ id: ID, passed: 1 }]);
  });

  it('is for whoever holds it, and lets them take no other', async () => {
    const { world, anna } = await granted();
    const boris = await world.signedIn(BORIS);
    assert.equal(await boris.ask(mark(true)), 'no-cubon');
    assert.equal(world.grant({ to: BORIS, cubons: [OTHER_ID] }), null);
    assert.equal(await boris.ask(mark(true, OTHER_ID)), null);
    assert.equal(await boris.ask(claim(await shared(anna))), 'one-cubon');
  });
});

describe('claiming a cubon', () => {
  it('has it be the claimer’s and nobody else’s, and theirs to pass on', async () => {
    const { world, anna } = await granted();
    const [boris, vera] = [
      await world.signedIn(BORIS),
      await world.signedIn(VERA),
    ];
    const link = await shared(anna);
    assert.equal(await boris.ask(claim(link)), null);
    assert.deepEqual(anna.cubons(), []);
    assert.deepEqual(boris.cubons(), [{ id: ID, passed: 1 }]);
    assert.equal(await vera.ask(claim(link)), 'claimed');
    assert.deepEqual(await world.claimable(link), { isGood: false });

    const next = await shared(boris, { id: ID, passed: 1 });
    assert.equal(await vera.ask(claim(next)), null);
    assert.equal(
      await anna.ask(claim(await shared(vera, { id: ID, passed: 2 }))),
      null,
    );
    assert.deepEqual(anna.cubons(), [{ id: ID, passed: 3 }]);
    assert.equal(await boris.ask(claim(link)), 'claimed');
  });

  it('gives nothing by a link that nobody was given', async () => {
    const { world, anna } = await granted();
    const boris = await world.signedIn(BORIS);
    const link = await shared(anna);
    const made = claimIn(link);
    assert.ok(made !== null);
    const seal = `${made.seal.startsWith('A') ? 'B' : 'A'}${made.seal.slice(1)}`;
    const wrong = [
      '',
      'cubon',
      claimText({ ...made, seal }),
      claimText({ ...made, id: OTHER_ID }),
      claimText({ ...made, giver: VERA }),
    ];
    const got = wrong.map(async (text) => [
      await boris.ask(claim(text)),
      await world.claimable(text),
    ]);
    const nothing = wrong.map(() => ['claimed', { isGood: false }]);
    assert.deepEqual(await Promise.all(got), nothing);
    assert.deepEqual(anna.cubons(), [CUBON]);
  });

  it('is no use to whoever has one, or its sheet, as it is', async () => {
    const { world, anna } = await granted(ID, OTHER_ID);
    const boris = await world.signedIn(BORIS);
    await boris.stand(DEEP);
    assert.equal(world.grant({ to: BORIS, cubons: ['102-0'] }), null);
    const link = await shared(anna);
    assert.equal(await boris.ask(claim(link)), 'one-cubon');
    assert.equal(await boris.ask({ do: 'redeem', cubon: '102-0' }), null);
    assert.equal(await boris.ask(claim(link)), 'one-sheet');
    assert.equal(anna.cubons()?.length, 2);
  });

  it('gives nothing by the link of a player who is no more', async () => {
    const { world, anna } = await granted();
    const boris = await world.signedIn(BORIS);
    const link = await shared(anna);
    world.forget(ANNA);
    assert.equal(await boris.ask(claim(link)), 'claimed');
  });
});
