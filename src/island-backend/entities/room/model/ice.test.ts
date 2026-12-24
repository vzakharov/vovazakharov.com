import assert from 'node:assert/strict';
import { it } from 'node:test';

import { iceServers } from './ice';

const turn = { TURN_KEY_ID: 'key', TURN_API_TOKEN: 'token' };
const relay = { urls: ['turn:relay.example'], username: 'u', credential: 'c' };

it('needs no provider for STUN, and both halves of a TURN key', async () => {
  const [stun] = await iceServers({});
  assert.match(String(stun?.urls), /^stun:/);
  await assert.rejects(iceServers({ TURN_KEY_ID: 'key' }), {
    name: 'TurnError',
  });
});

it('lists the relays whether Cloudflare names one or several', async (t) => {
  const answers = [
    { iceServers: relay },
    { iceServers: [relay] },
    { iceServers: 'none' },
  ];
  t.mock.method(globalThis, 'fetch', () => Response.json(answers.shift()));
  assert.deepEqual(await iceServers(turn), [relay]);
  assert.deepEqual(await iceServers(turn), [relay]);
  await assert.rejects(iceServers(turn), { name: 'TurnError' });
});
