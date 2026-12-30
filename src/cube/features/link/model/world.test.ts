import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { base64url, type Entry } from '@/cube/shared/backend-protocol';

import { settled, stoodUp } from './fake-world';

const idOf = (byte: number): string => base64url(new Uint8Array(32).fill(byte));
const ME = { id: idOf(1), session: 'mine' };
const YOU = idOf(2);

const MOUNT = { at: { u: 1, v: 0.5 }, facing: { u: -1, v: 0 }, onPost: false };
const sold = (seq: number, room: string, owner: string): Entry => ({
  about: 'room',
  seq,
  room,
  owner,
  mount: MOUNT,
});
const purse = (seq: number, balance: number): Entry => ({
  about: 'player',
  seq,
  player: ME.id,
  balance,
  matchboxes: [{ room: '9/1/1', matches: 2 }],
});
const WELCOME = {
  news: 'welcome',
  player: ME.id,
  body: 'me',
  session: 'renewed',
  sins: 0,
};
const GIFT = { cubles: 100, isFirst: false };
const TAX = { on: 'teleportation', price: 18 };
const HERE = { room: '3/1/1', u: 0.5, v: 0.5, eyeAbove: 0.2, scale: 1, yaw: 0 };
const DEATH = { news: 'death', death: { pose: HERE, by: HERE, at: 5 } };

/** A world whose hello the server has taken. */
async function welcomed() {
  const stood = stoodUp(ME);
  const server = stood.server();
  server.open();
  const hello = server.said.at(-1);
  server.tell({ ...WELCOME, gift: GIFT });
  server.tell({
    news: 'entries',
    entries: [sold(3, '3/1/1', ME.id), sold(4, '3/0/1', YOU), purse(5, 100)],
  });
  server.answer();
  await settled();
  return { ...stood, latest: stood.server, server, hello };
}

describe('the page’s end of the world', () => {
  it('says hello by its session, keeps the renewed one and reads its purse', async () => {
    const { world, hello, identity } = await welcomed();
    assert.deepEqual(hello, {
      do: 'hello',
      ask: 1,
      since: 0,
      session: 'mine',
    });
    assert.deepEqual(identity(), { ...ME, session: 'renewed' });
    assert.equal(world.purse()?.balance, 100);
    assert.deepEqual(world.purse()?.matchboxes, [
      { room: '9/1/1', matches: 2 },
    ]);
    assert.deepEqual([...(world.purse()?.holdings.keys() ?? [])], ['3/1/1']);
    assert.deepEqual([...world.altered().sold.keys()], ['3/1/1', '3/0/1']);
    assert.deepEqual(world.told().gift, GIFT);
    world.thanked();
    assert.equal(world.told().gift, null);
  });

  it('knows where its player left, until a later welcome names nowhere', async () => {
    const { world, server } = await welcomed();
    assert.equal(world.told().left, null);
    server.tell({ ...WELCOME, left: HERE, isHunted: true });
    assert.deepEqual(world.told().left, HERE);
    assert.equal(world.told().isHunted, true);
    server.tell({ ...WELCOME, isAshore: true });
    assert.equal(world.told().left, 'ashore');
    server.tell(WELCOME);
    assert.equal(world.told().left, null);
    assert.equal(world.told().isHunted, false);
  });

  it('starts from what it was built with, and asks for what is later', () => {
    const { world, server } = stoodUp(null, [sold(3, '3/1/1', YOU)]);
    assert.deepEqual([...world.altered().sold.keys()], ['3/1/1']);
    server().open();
    assert.deepEqual(server().said, [{ do: 'hello', ask: 1, since: 3 }]);
    server().tell({ news: 'entries', entries: [sold(4, '3/0/1', YOU)] });
    assert.deepEqual([...world.altered().sold.keys()], ['3/1/1', '3/0/1']);
  });

  it('keeps the altered world as it was when only a purse or scores change', async () => {
    const { world, server } = await welcomed();
    const before = world.altered();
    const thing = 'scores/3/1/1/0/1/hunt #1';
    server.tell({
      news: 'entries',
      entries: [purse(6, 40), { about: 'undone', seq: 7, thing }],
    });
    assert.equal(world.purse()?.balance, 40);
    assert.ok(world.told().ledger.has(thing));
    assert.equal(world.altered(), before);
  });

  it('tells of what is spent until the page has shown it, never of what comes in', async () => {
    const { world, server } = await welcomed();
    assert.equal(world.told().spent, null);
    server.tell({ news: 'entries', entries: [purse(6, 99)] });
    server.tell({ news: 'entries', entries: [purse(7, 50)] });
    assert.deepEqual(world.told().spent, { paid: 50, had: 100, has: 50 });
    world.counted();
    assert.equal(world.told().spent, null);
    server.tell({ news: 'entries', entries: [purse(8, 150)] });
    assert.equal(world.told().spent, null);
  });

  it('takes the first balance of a sign-in for no payment, whatever the build had', async () => {
    const { world, server } = stoodUp(ME, [purse(5, 300)]);
    server().open();
    server().tell(WELCOME);
    assert.equal(world.purse()?.balance, 300);
    server().tell({ news: 'entries', entries: [purse(9, 120)] });
    server().answer();
    await settled();
    assert.equal(world.told().spent, null);
    server().tell({ news: 'entries', entries: [purse(10, 71)] });
    assert.deepEqual(world.told().spent, { paid: 49, had: 120, has: 71 });
  });

  it('tells on coming back only of what was paid meanwhile', async () => {
    const { world, latest, stop } = await welcomed();
    const back = async (...entries: object[]) => {
      stop();
      world.tend();
      latest().open();
      latest().tell(WELCOME);
      if (entries.length > 0) latest().tell({ news: 'entries', entries });
      latest().answer();
      await settled();
      return world.told().spent;
    };
    assert.equal(await back(), null);
    assert.deepEqual(await back(purse(6, 51)), { paid: 49, had: 100, has: 51 });
  });

  it('takes another player’s balance for no payment, nor shows them the last one’s', async () => {
    const { world, server, signIn } = await welcomed();
    server.tell({ news: 'entries', entries: [purse(6, 51)] });
    signIn({ id: YOU, session: 'yours' });
    assert.equal(world.told().spent, null);
    server.tell({ ...WELCOME, player: YOU, session: 'yours' });
    const yours = (seq: number, balance: number) => ({
      news: 'entries',
      entries: [{ ...purse(seq, balance), player: YOU }],
    });
    server.tell(yours(7, 20));
    server.tell(yours(8, 10));
    server.answer();
    await settled();
    assert.equal(world.told().spent, null);
    server.tell(yours(9, 9));
    assert.deepEqual(world.told().spent, { paid: 1, had: 10, has: 9 });
  });

  it('leaves a payment unshown where its player dies', async () => {
    const { world, server } = await welcomed();
    server.tell({ news: 'entries', entries: [purse(6, 51)] });
    server.tell(DEATH);
    assert.equal(world.told().spent, null);
  });

  it('tells of a tax until the page has shown it, or its player dies', async () => {
    const { world, server } = await welcomed();
    server.tell({ news: 'taxed', ...TAX });
    assert.deepEqual(world.told().tax, TAX);
    world.taxShown();
    assert.equal(world.told().tax, null);
    server.tell({ news: 'taxed', ...TAX });
    server.tell(DEATH);
    assert.equal(world.told().tax, null);
  });

  it('tells of a tax owed and when it falls due, until it is taken, forgiven or died of', async () => {
    const { world, server } = await welcomed();
    const owed = { ...TAX, waitsMs: 4000, back: HERE };
    const owe = { news: 'owed', owed };
    const before = performance.now();
    server.tell({ news: 'taxed', ...TAX });
    server.tell(owe);
    const { falls = 0, ...told } = world.told().owed ?? {};
    assert.deepEqual(told, owed);
    assert.ok(falls >= before + 4000 && falls <= performance.now() + 4000);
    assert.equal(world.told().tax, null);
    server.tell({ news: 'taxed', ...TAX });
    assert.equal(world.told().owed, null);
    assert.deepEqual(world.told().tax, TAX);
    server.tell(owe);
    server.tell({ news: 'owed', owed: null });
    assert.equal(world.told().owed, null);
    server.tell(owe);
    server.tell(DEATH);
    assert.equal(world.told().owed, null);
  });

  it('tells of a waived tax, and charges it to nobody', async () => {
    const { world, server } = await welcomed();
    const owed = { ...TAX, waitsMs: 4000, back: HERE };
    server.tell({ news: 'owed', owed });
    assert.equal(world.owed()?.price, TAX.price);
    server.tell({ news: 'owed', owed: { ...owed, isWaived: true } });
    assert.equal(world.told().owed?.isWaived, true);
    assert.equal(world.owed(), null);
  });

  it('answers with the claim a share asked for, or why there is none', async () => {
    const { world, server } = await welcomed();
    const cubon = { id: '1f3a5c7e', passed: 0 };
    const answered = async (more: object) => {
      const sharing = world.share(cubon);
      const { ask, ...asked } = server.said.at(-1) ?? {};
      assert.deepEqual(asked, { do: 'share', cubon });
      server.tell({ news: 'answer', ask, ...more });
      return sharing;
    };
    assert.equal((await answered({ claim: 'a.b.c' })).claim, 'a.b.c');
    assert.equal((await answered({ denied: 'no-cubon' })).denied, 'no-cubon');
  });

  it('answers each ask by its own number, with a denial or none', async () => {
    const { world, server } = await welcomed();
    const buying = world.ask({ do: 'buy', room: '3/0/0', mount: MOUNT });
    const taking = world.ask({ do: 'take', room: '3/0/0' });
    const [first, second] = server.said.slice(-2).map(({ ask }) => ask);
    server.tell({ news: 'answer', ask: second, denied: 'no-match' });
    server.tell({ news: 'answer', ask: first });
    assert.equal(await buying, null);
    assert.equal(await taking, 'no-match');
  });

  it('rejects an ask out of reach, and one the connection is lost under', async () => {
    const { world } = stoodUp(null);
    await assert.rejects(world.ask({ do: 'risen' }), /out of reach/);
    const { world: other, server } = await welcomed();
    const asking = other.ask({ do: 'take', room: '3/0/0' });
    server.close();
    await assert.rejects(asking, /out of reach/);
  });

  it('hears that everybody around a movement has been told of, unless the connection is lost first', async () => {
    const { world, server } = await welcomed();
    let met = 0;
    const onMet = (): void => {
      met += 1;
    };
    assert.ok(world.move({ pose: HERE, watch: ['3/1/1'] }, onMet));
    await settled();
    assert.equal(met, 0);
    server.answer();
    await settled();
    assert.equal(met, 1);
    world.move({ pose: HERE, watch: ['3/1/1'] }, onMet);
    server.close();
    await settled();
    assert.equal(met, 1);
    assert.ok(!world.move({ pose: HERE }, onMet));
  });

  it('refuses to send what is no command', async () => {
    const {
      world,
      server: { said },
    } = await welcomed();
    const before = [...said];
    await assert.rejects(world.ask({ do: 'free', count: 1.5 }));
    assert.deepEqual(said, before);
  });

  it('signs out by a session turned away, and knows no purse', async () => {
    const { world, server, identity } = stoodUp(ME);
    server().open();
    server().answer('signed-out');
    await settled();
    assert.equal(identity(), null);
    assert.equal(world.purse(), null);
  });

  it('says hello again for whoever signs in, dropping the last one’s purse', async () => {
    const { world, server, signIn } = await welcomed();
    signIn({ id: YOU, session: 'yours' });
    assert.equal(world.purse(), null);
    assert.deepEqual(server.said.at(-1), {
      do: 'hello',
      ask: 2,
      since: 5,
      session: 'yours',
    });
    // A welcome still under way for the last one changes nothing.
    server.tell({ ...WELCOME, session: 'late' });
    assert.equal(world.purse(), null);
    server.tell({ ...WELCOME, player: YOU, session: 'yours', sins: 2 });
    assert.equal(world.told().sins, 2);
    server.tell({ news: 'sins', sins: 1 });
    assert.equal(world.told().sins, 1);
    assert.deepEqual([...(world.purse()?.holdings.keys() ?? [])], ['3/0/1']);
  });

  it('shows the last one’s purse to nobody while it is out of reach', async () => {
    const { world, server, signIn } = await welcomed();
    server.close();
    assert.equal(world.purse()?.balance, 100);
    signIn({ id: YOU, session: 'yours' });
    assert.equal(world.purse(), null);
    assert.ok(!world.told().isCaughtUp);
  });

  it('holds a death until it is watched through', async () => {
    const { world, server } = await welcomed();
    server.tell(DEATH);
    assert.equal(world.death()?.at, 5);
    const epoch = world.epoch();
    world.rise();
    assert.equal(world.death(), null);
    server.answer();
    await settled();
    assert.ok(world.epoch() > epoch);
  });

  it('says again that it rose where the first word of it was lost', async () => {
    const { world, server, latest, stop } = await welcomed();
    server.tell(DEATH);
    stop();
    world.rise();
    world.tend();
    latest().open();
    latest().tell(DEATH);
    assert.equal(world.death(), null);
    assert.equal(latest().said.at(-1)?.['do'], 'risen');
  });

  it('drops a death no later hello tells of', async () => {
    const { world, server, latest, stop } = await welcomed();
    server.tell(DEATH);
    stop();
    assert.notEqual(world.death(), null);
    world.tend();
    latest().open();
    latest().answer();
    await settled();
    assert.equal(world.death(), null);
  });

  it('leaves while its tab is hidden, and comes back with it', async () => {
    const { world, server, sockets } = await welcomed();
    const count = sockets();
    Object.assign(document, { hidden: true });
    document.dispatchEvent(new Event('visibilitychange'));
    assert.equal(server.readyState, 3);
    world.tend();
    assert.equal(sockets(), count);
    Object.assign(document, { hidden: false });
    document.dispatchEvent(new Event('visibilitychange'));
    world.tend();
    assert.equal(sockets(), count + 1);
  });

  it('waits before it calls again on a server that hung up', async () => {
    const { world, server, sockets } = await welcomed();
    const count = sockets();
    server.close();
    world.tend();
    assert.equal(sockets(), count);
  });

  it('knows where its body is, and nowhere out on the island', () => {
    const { world } = stoodUp(ME);
    assert.equal(world.standsAt(), null);
    world.move({ pose: HERE });
    assert.deepEqual(world.standsAt(), HERE);
    world.move({ pose: HERE, ashore: true });
    assert.equal(world.standsAt(), null);
  });

  it('hands on the bodies it hears of', async () => {
    const { world, server } = await welcomed();
    const seen: string[] = [];
    const stop = world.onPresence(({ id }) => {
      seen.push(id);
    });
    server.tell({ id: 'a', pose: HERE });
    stop();
    server.tell({ id: 'b', pose: null });
    assert.deepEqual(seen, ['a']);
  });
});
