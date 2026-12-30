import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { ME, settled, stoodUp, WELCOME_NEWS } from './fake-world';

/** A world whose player has been told that the cubons of `taken` are taken from them. */
async function welcomed(...taken: string[]) {
  const stood = stoodUp(ME);
  const server = stood.server();
  server.open();
  server.tell({ ...WELCOME_NEWS, taken });
  server.answer();
  await settled();
  return { ...stood, latest: stood.server, server };
}

describe('the page’s end of a player’s cubons', () => {
  it('answers with the claim a share asked for, or why there is none', async () => {
    const { world, server } = await welcomed();
    const cubon = { id: '1f3a5c7e', passed: 0 };
    const sharing = world.share(cubon);
    const asked = server.answer({ claim: 'a.b.c' });
    assert.deepEqual(asked, { do: 'share', cubon });
    assert.equal((await sharing).claim, 'a.b.c');
    const again = world.share(cubon);
    server.answer({ denied: 'no-cubon' });
    assert.equal((await again).denied, 'no-cubon');
  });

  it('answers with the room a cubon taken from the player is in', async () => {
    const { world, server } = await welcomed('run-0');
    const following = world.follow('run-0');
    const asked = server.answer({ room: '3/1/1' });
    assert.deepEqual(asked, { do: 'follow', cubon: 'run-0' });
    assert.equal((await following).room, '3/1/1');
  });

  it('tells which are taken until the page has said so, or another of theirs has', async () => {
    const { world, server } = await welcomed('run-0');
    assert.deepEqual(world.told().taken, ['run-0']);
    server.tell({ news: 'taken', taken: ['run-0', 'run-1', 'run-2'] });
    world.takenTold('run-0');
    assert.deepEqual(world.told().taken, ['run-1', 'run-2']);
    assert.deepEqual(server.answer(), { do: 'heard', cubon: 'run-0' });
    server.tell({ news: 'taken', taken: ['run-2'] });
    assert.deepEqual(world.told().taken, ['run-2']);
  });

  it('tells of one again where the word that it was told was lost', async () => {
    const { world, latest, stop } = await welcomed('run-0');
    stop();
    world.takenTold('run-0');
    assert.deepEqual(world.told().taken, []);
    world.tend();
    latest().open();
    latest().tell({ ...WELCOME_NEWS, taken: ['run-0'] });
    assert.deepEqual(world.told().taken, ['run-0']);
  });

  it('shows them to nobody else', async () => {
    const { world, signIn } = await welcomed('run-0');
    signIn(null);
    assert.deepEqual(world.told().taken, []);
  });
});
