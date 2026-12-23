import type * as CF from '@cloudflare/workers-types';
import assert from 'node:assert/strict';
import { it } from 'node:test';

import { FLIGHT_SIGNAL } from '@/island/shared/flight-protocol';

import { IslandRoom } from '@/island-backend/entities/room';

import { worker } from './worker';

type Options = {
  headers: { Authorization: string };
  method: string;
  redirect: string;
};
type Bindings = Parameters<typeof worker.fetch>[1];
type Lease = { deadline: number; invite: string | null };

function fixture() {
  const values = new Map<string, unknown>();
  const storage = {
    alarm: undefined as number | undefined,
    kv: {
      get: (name: string) => values.get(name),
      put: (name: string, value: unknown) => values.set(name, value),
      delete: (name: string) => values.delete(name),
    },
    setAlarm: (deadline: number) => {
      storage.alarm = deadline;
    },
    deleteAlarm: () => {
      storage.alarm = undefined;
    },
  };
  const env = {
    FLIGHT_LABEL: `island-88-${'a'.repeat(24)}`,
    LAUNCH_TOKEN: 'b'.repeat(64),
    VAST_CLEANUP_KEY: 'test-cleanup',
  };
  const sockets: Array<{
    tags?: string[];
    readyState: number;
    deserializeAttachment: () => unknown;
    send?: (message: string) => void;
  }> = [];
  // Node's test doubles implement only the Cloudflare methods used by this room.
  /* eslint-disable @typescript-eslint/no-unsafe-type-assertion */
  const room = new IslandRoom(
    {
      storage,
      getWebSockets: (tag?: string) =>
        sockets.filter(
          (s) => tag === undefined || (s.tags ?? ['host']).includes(tag),
        ),
    } as unknown as CF.DurableObjectState,
    env,
  );
  const bindings = {
    ...env,
    ROOM: { get: (): IslandRoom => room, idFromName: () => 'island' },
  } as unknown as Bindings;
  const manage = async (method: string, token = env.LAUNCH_TOKEN) =>
    worker.fetch(
      new Request('https://island.example/lease', {
        method,
        headers: { Authorization: `Bearer ${token}` },
      }) as unknown as CF.Request,
      bindings,
    );
  /* eslint-enable @typescript-eslint/no-unsafe-type-assertion */
  return { env, storage, sockets, room, manage };
}

it('private lease arms once and exposes only a ready host invite to the launcher', async () => {
  const { storage, sockets, manage } = fixture();
  assert.equal((await manage('POST', 'guest')).status, 403);
  const before = Date.now();
  const lease = await (await manage('POST')).json<Lease>();
  assert.equal(storage.alarm, lease.deadline);
  assert.ok(
    lease.deadline >= before + 1_800_000 &&
      lease.deadline <= Date.now() + 1_800_000,
  );
  assert.equal(lease.invite, null);
  assert.equal((await manage('POST')).status, 409);
  sockets.push({
    readyState: 1,
    deserializeAttachment: () => ({
      ...lease,
      id: 'room',
      invite: 'test-invite',
    }),
  });
  assert.equal((await manage('GET', 'guest')).status, 403);
  assert.equal(
    (await (await manage('GET')).json<Lease>()).invite,
    'test-invite',
  );
});

it('expired lease retries even with no renderer and verifies only its own VM is gone', async (t) => {
  const { env, room, storage, manage } = fixture();
  const calls: string[] = [];
  const other = { id: 11, label: `${env.FLIGHT_LABEL}a` };
  const ours = { id: 12, label: env.FLIGHT_LABEL };
  const responses = [
    new Response(null, { status: 503 }),
    Response.json({ success: true, instances: [other, ours] }),
    Response.json({ success: true }),
    Response.json({ success: true, instances: [other] }),
  ];
  t.mock.method(globalThis, 'fetch', (url: string, options: Options) => {
    assert.equal(options.headers.Authorization, 'Bearer test-cleanup');
    assert.equal(options.redirect, 'error');
    if (options.method === 'DELETE') calls.push(url);
    else assert.equal(url, 'https://console.vast.ai/api/v1/instances/');
    return responses.shift();
  });
  await manage('POST');
  await room.alarm();
  assert.equal(responses.length, 4);
  await manage('DELETE');
  await room.alarm();
  assert.ok((storage.alarm ?? 0) > Date.now());
  await room.alarm();
  assert.deepEqual(calls, ['https://console.vast.ai/api/v0/instances/12/']);
  assert.notEqual(storage.kv.get('rental'), undefined);
  await room.alarm();
  assert.equal(storage.alarm, undefined);
  assert.equal(storage.kv.get('rental'), undefined);
});

it('isolates signaling while a guest leaves and another keeps flying', () => {
  const { sockets, room } = fixture();
  const deadline = Date.now() + 60_000;
  function connect(host = false) {
    const id = crypto.randomUUID();
    const messages: unknown[] = [];
    const socket = {
      readyState: 1,
      tags: host ? ['host'] : ['guest', id],
      deserializeAttachment: () => ({
        id,
        deadline,
        invite: host ? 'invite' : null,
      }),
      send(message: string) {
        messages.push(JSON.parse(message));
      },
      close() {
        socket.readyState = 3;
      },
    };
    sockets.push(socket);
    // Only the room's WebSocket methods are needed for routing.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    return { id, messages, socket: socket as unknown as CF.WebSocket };
  }
  const host = connect(true),
    first = connect(),
    second = connect();
  const forged = JSON.stringify({ peer: second.id, left: true });
  room.webSocketMessage(first.socket, forged);
  room.webSocketClose(first.socket, FLIGHT_SIGNAL.leave);
  room.webSocketMessage(second.socket, 'answer');
  room.webSocketError(second.socket);
  assert.deepEqual(host.messages, [
    { peer: first.id, signal: forged },
    { peer: first.id, left: true },
    { peer: second.id, signal: 'answer' },
    { peer: second.id, offline: true },
  ]);
  room.webSocketMessage(
    host.socket,
    JSON.stringify({ peer: second.id, signal: 'offer' }),
  );
  assert.deepEqual(first.messages, []);
  assert.deepEqual(second.messages, [{ signal: 'offer' }]);
});
