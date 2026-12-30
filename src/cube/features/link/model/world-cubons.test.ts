import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { base64url } from '@/cube/shared/backend-protocol';

import { settled, stoodUp } from './fake-world';

const ME = { id: base64url(new Uint8Array(32).fill(1)), session: 'mine' };
const WELCOME = {
  news: 'welcome',
  player: ME.id,
  body: 'me',
  session: 'renewed',
  sins: 0,
};

/** A world whose player has been told that the cubons of `taken` are taken from them. */
async function welcomed(...taken: string[]) {
  const stood = stoodUp(ME);
  const server = stood.server();
  server.open();
  server.tell({ ...WELCOME, taken });
  server.answer();
  await settled();
  return { ...stood, latest: stood.server, server };
}

/** Has `server` answer what the page asked last with `more`, and says what that was. */
function answered(
  server: Awaited<ReturnType<typeof welcomed>>['server'],
  more: object,
): object {
  const { ask, ...asked } = server.said.at(-1) ?? {};
  server.tell({ news: 'answer', ask, ...more });
  return asked;
}

describe('the page’s end of a player’s cubons', () => {
  it('answers with the claim a share asked for, or why there is none', async () => {
    const { world, server } = await welcomed();
    const cubon = { id: '1f3a5c7e', passed: 0 };
    const sharing = world.share(cubon);
    const asked = answered(server, { claim: 'a.b.c' });
    assert.deepEqual(asked, { do: 'share', cubon });
    assert.equal((await sharing).claim, 'a.b.c');
    const again = world.share(cubon);
    answered(server, { denied: 'no-cubon' });
    assert.equal((await again).denied, 'no-cubon');
  });

  it('answers with the room a cubon taken from the player is in', async () => {
    const { world, server } = await welcomed('run-0');
    const following = world.follow('run-0');
    const asked = answered(server, { room: '3/1/1' });
    assert.deepEqual(asked, { do: 'follow', cubon: 'run-0' });
    assert.equal((await following).room, '3/1/1');
  });

  it('tells which are taken until the page has said so, or another of theirs has', async () => {
    const { world, server } = await welcomed('run-0');
    assert.deepEqual(world.told().taken, ['run-0']);
    server.tell({ news: 'taken', taken: ['run-0', 'run-1', 'run-2'] });
    world.takenTold('run-0');
    assert.deepEqual(world.told().taken, ['run-1', 'run-2']);
    assert.deepEqual(answered(server, {}), { do: 'heard', cubon: 'run-0' });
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
    latest().tell({ ...WELCOME, taken: ['run-0'] });
    assert.deepEqual(world.told().taken, ['run-0']);
  });

  it('shows them to nobody else', async () => {
    const { world, signIn } = await welcomed('run-0');
    signIn(null);
    assert.deepEqual(world.told().taken, []);
  });
});
