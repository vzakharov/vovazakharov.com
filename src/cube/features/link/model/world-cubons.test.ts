import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Taken } from '@/cube/shared/backend-protocol';

import { ME, settled, stoodUp, WELCOME_NEWS } from './fake-world';

const takenOne = (cubon: string): Taken => ({ cubon, isRedeemed: false });
const RUN = takenOne('run-0');

/** A world whose player has been told that the cubons of `taken` are taken from them. */
async function welcomed(...taken: Taken[]) {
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
    const { world, server } = await welcomed(RUN);
    const following = world.follow('run-0');
    const asked = server.answer({ room: '3/1/1' });
    assert.deepEqual(asked, { do: 'follow', cubon: 'run-0' });
    assert.equal((await following).room, '3/1/1');
  });

  it('tells which are taken until the page has said so, or another of theirs has', async () => {
    const { world, server } = await welcomed(RUN);
    assert.deepEqual(world.told().taken, [RUN]);
    server.tell({
      news: 'taken',
      taken: [RUN, takenOne('run-1'), takenOne('run-2')],
    });
    world.takenTold(RUN);
    assert.deepEqual(world.told().taken, [
      takenOne('run-1'),
      takenOne('run-2'),
    ]);
    assert.deepEqual(server.answer(), { do: 'heard', ...RUN });
    server.tell({ news: 'taken', taken: [takenOne('run-2')] });
    assert.deepEqual(world.told().taken, [takenOne('run-2')]);
  });

  it('tells that one is redeemed after it has said that it is taken', async () => {
    const { world, server } = await welcomed(RUN);
    world.takenTold(RUN);
    server.answer();
    const redeemed = { ...RUN, isRedeemed: true };
    server.tell({ news: 'taken', taken: [redeemed] });
    assert.deepEqual(world.told().taken, [redeemed]);
    world.takenTold(redeemed);
    assert.deepEqual(world.told().taken, []);
    assert.deepEqual(server.answer(), { do: 'heard', ...redeemed });
  });

  it('tells of one again where the word that it was told was lost', async () => {
    const { world, latest, stop } = await welcomed(RUN);
    stop();
    world.takenTold(RUN);
    assert.deepEqual(world.told().taken, []);
    world.tend();
    latest().open();
    latest().tell({ ...WELCOME_NEWS, taken: [RUN] });
    assert.deepEqual(world.told().taken, [RUN]);
  });

  it('shows them to nobody else', async () => {
    const { world, signIn } = await welcomed(RUN);
    signIn(null);
    assert.deepEqual(world.told().taken, []);
  });
});
