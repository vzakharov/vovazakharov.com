import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { ME, settled, stoodUp, WELCOME_NEWS } from './fake-world';

/** A world whose player has yet to be told of the creatures `woken`. */
async function welcomed(...woken: string[]) {
  const { server: latest, ...stood } = stoodUp(ME);
  const server = latest();
  server.open();
  server.tell({ ...WELCOME_NEWS, woken });
  server.answer();
  await settled();
  return { ...stood, server };
}

describe('the page’s end of the creatures out of a player’s drawings', () => {
  it('tells of each until the page has said so, or the world has no more of it', async () => {
    const { world, server } = await welcomed('one', 'two');
    assert.deepEqual(world.told().woken, ['one', 'two']);
    world.wokenTold('one');
    assert.deepEqual(world.told().woken, ['two']);
    assert.deepEqual(server.answer(), { do: 'woke', creature: 'one' });
    server.tell({ news: 'woken', woken: [] });
    assert.deepEqual(world.told().woken, []);
  });

  it('asks to be taken to one by name, or to whichever a push was about', async () => {
    const { world, server } = await welcomed('one');
    const visiting = world.visit('one');
    const led = { room: '3/1/1', creature: 'one' };
    assert.deepEqual(server.answer(led), { do: 'visit', creature: 'one' });
    assert.partialDeepStrictEqual(await visiting, led);
    const again = world.visit();
    assert.deepEqual(server.answer({ denied: 'gone' }), { do: 'visit' });
    assert.equal((await again).denied, 'gone');
  });

  it('tells nobody else of them, nor what a push to them is signed by', async () => {
    const { world, signIn } = await welcomed('one');
    assert.equal(world.told().pushKey, WELCOME_NEWS.pushKey);
    signIn(null);
    assert.deepEqual(world.told().woken, []);
    assert.equal(world.told().pushKey, null);
  });
});
