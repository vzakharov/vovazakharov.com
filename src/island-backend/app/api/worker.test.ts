import assert from 'node:assert/strict';
import nodePath from 'node:path';
import { after, afterEach, before, it } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { createTestHarness, experimental_readRawConfig } from 'wrangler';
import { z } from 'zod';

import { FLIGHT_SIGNAL } from '@/island/shared/flight-protocol';

import {
  leaseStatusSchema,
  reservedSchema,
} from '@/island-backend/entities/room';

// test-reads: backends/island/index.ts backends/island/wrangler.jsonc

// The Worker runs in Cloudflare's own runtime, under the date and flags it is
// deployed with, and everything it fetches comes to this process's `fetch`.

const root = nodePath.resolve(
  import.meta.dirname,
  '../../../../backends/island',
);
const { rawConfig } = experimental_readRawConfig({
  config: nodePath.join(root, 'wrangler.jsonc'),
});
const origin = 'https://island.example';
const vars = {
  FLIGHT_LABEL: `island-88-${'a'.repeat(24)}`,
  LAUNCH_TOKEN: 'b'.repeat(64),
  HOST_KEY: 'c'.repeat(64),
  VAST_CLEANUP_KEY: 'test-cleanup',
};
const server = createTestHarness({
  root,
  // The assets are a build's output, which no test here reads.
  workers: [{ config: { ...rawConfig, assets: undefined, vars } }],
});
before(async () => server.listen());
afterEach(async () => server.reset());
after(async () => server.close());

const ask = async (
  path: string,
  method = 'GET',
  headers: Record<string, string> = {},
) => server.fetch(`${origin}${path}`, { method, headers });

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

const lease = async (method = 'GET') => {
  const answer = await ask('/lease', method, bearer(vars.LAUNCH_TOKEN));
  assert.equal(answer.status, 200);
  return leaseStatusSchema.parse(await answer.json());
};

const signal = async (ticket: string, from = origin) =>
  ask(FLIGHT_SIGNAL.path, 'GET', {
    Upgrade: 'websocket',
    Origin: from,
    'Sec-WebSocket-Protocol': `${FLIGHT_SIGNAL.protocol}, ${ticket}`,
  });

async function eventually(
  met: () => boolean | Promise<boolean>,
  tries = 250,
): Promise<void> {
  if (await met()) return;
  assert.ok(tries > 0, `Never came true: ${String(met)}`);
  await sleep(20);
  await eventually(met, tries - 1);
}

/** Joins with `ticket`. `next` waits for what the room says next, its closing the socket included. */
async function join(ticket: string) {
  const { webSocket: socket } = await signal(ticket);
  assert.ok(socket);
  const heard = new ReadableStream<unknown>({
    start(controller) {
      socket.addEventListener('message', ({ data }) => {
        controller.enqueue(JSON.parse(z.string().parse(data)));
      });
      socket.addEventListener('close', ({ code, reason }) => {
        controller.enqueue({ code, reason });
      });
    },
  }).getReader();
  socket.accept();
  return {
    socket,
    next: async () => (await heard.read()).value,
    say: (message: object) => {
      socket.send(JSON.stringify(message));
    },
  };
}

/**
 * Puts the room to sleep, as Cloudflare does ten seconds after it last had
 * anything to do. That is also when a socket the room closed finishes closing.
 */
const hibernate = async () =>
  server.getWorker().evictDurableObject('IslandRoom', {
    name: 'island',
    webSockets: 'hibernate',
  });

/** A host in its room with two guests, everyone introduced and the room asleep. */
async function flight() {
  await lease('POST');
  const host = await join(`host-${vars.HOST_KEY}`);
  const { invite } = reservedSchema.parse(await host.next());
  const seat = async () => {
    const guest = await join(`guest-${invite}`);
    const { peer } = z.object({ peer: z.uuid() }).parse(await host.next());
    await guest.next();
    const about = (news: object) => ({ peer, ...news });
    return { ...guest, about };
  };
  const [first, second] = [await seat(), await seat()];
  await hibernate();
  return { host, invite, first, second };
}

it('lets in only the launcher, the host, invited guests and the page itself', async () => {
  const statuses = async (...answers: Array<ReturnType<typeof ask>>) =>
    (await Promise.all(answers)).map(({ status }) => status);
  const { invite } = await flight();
  assert.deepEqual(
    await statuses(
      ask('/lease'),
      ask('/lease', 'DELETE', bearer(vars.HOST_KEY)),
      ask('/reserve', 'POST', bearer(vars.HOST_KEY)),
      ask('/reserve', 'POST', { ...bearer('guest'), Origin: origin }),
      signal(`guest-${invite}`, 'https://elsewhere.example'),
      signal('guest-undefined'),
      signal(`guest-${vars.HOST_KEY}`),
      signal('host-undefined'),
      signal(`host-${vars.HOST_KEY}`),
    ),
    Array.from({ length: 9 }, () => 403),
  );
  assert.deepEqual(
    await statuses(
      ask(FLIGHT_SIGNAL.path, 'GET', { Origin: origin }),
      ask('/reserve', 'GET', { Origin: origin }),
      ask('/elsewhere'),
    ),
    [426, 404, 404],
  );
});

it('arms a lease once, and tells the launcher the invite once the host is in', async () => {
  const earliest = Date.now() + 1_800_000;
  const { deadline, invite } = await lease('POST');
  assert.ok(deadline !== undefined && deadline >= earliest);
  assert.ok(deadline <= Date.now() + 1_800_000);
  assert.equal(invite, null);
  const again = await ask('/lease', 'POST', bearer(vars.LAUNCH_TOKEN));
  assert.equal(again.status, 409);
  const host = await join(`host-${vars.HOST_KEY}`);
  const issued = reservedSchema.parse(await host.next());
  assert.deepEqual(await lease(), issued);
  assert.equal(issued.deadline, deadline);
});

it('keeps an invite issued ahead of the host for the guests already waiting', async () => {
  await lease('POST');
  const answer = await ask('/reserve', 'POST', {
    ...bearer(vars.HOST_KEY),
    Origin: origin,
  });
  const issued = reservedSchema.parse(await answer.json());
  const guest = await join(`guest-${issued.invite}`);
  const { deadline } = issued;
  assert.deepEqual(await guest.next(), {
    waiting: true,
    deadline,
    lease: deadline,
  });
  const host = await join(`host-${vars.HOST_KEY}`);
  assert.deepEqual(await host.next(), issued);
  const ice = [{ urls: 'stun:stun.cloudflare.com:3478' }];
  assert.deepEqual(await guest.next(), { ice, deadline, lease: deadline });
});

it('keeps guests apart, and the host told who left and who only lost signaling', async () => {
  const { host, first, second } = await flight();
  const forged = second.about({ left: true });
  first.say(forged);
  assert.deepEqual(
    await host.next(),
    first.about({ signal: JSON.stringify(forged) }),
  );
  first.socket.close(FLIGHT_SIGNAL.leave);
  assert.deepEqual(await host.next(), first.about({ left: true }));
  host.say(second.about({ signal: 'offer' }));
  assert.deepEqual(await second.next(), { signal: 'offer' });
  second.socket.close(1000);
  assert.deepEqual(await host.next(), second.about({ offline: true }));
});

for (const [how, code, reason] of [
  ['leaves', FLIGHT_SIGNAL.leave, 'Host disconnected'],
  ['drops', 1000, FLIGHT_SIGNAL.lost],
] as const)
  it(`tells every guest when the host ${how}, and lets it back in on the same invite`, async () => {
    const { host, invite, first, second } = await flight();
    host.socket.close(code);
    assert.deepEqual(await host.next(), { code: 1000, reason: '' });
    await hibernate();
    const goodbye = { code: 1000, reason };
    assert.deepEqual(await first.next(), goodbye);
    assert.deepEqual(await second.next(), goodbye);
    const back = await join(`host-${vars.HOST_KEY}`);
    assert.equal(reservedSchema.parse(await back.next()).invite, invite);
  });

it('ends the flight and destroys its own machine, and clears the lease only once Vast lists it no more', async (t) => {
  const calls: string[] = [];
  const other = { id: 11, label: `${vars.FLIGHT_LABEL}a` };
  const ours = { id: 12, label: vars.FLIGHT_LABEL };
  const listing = (...instances: object[]) =>
    Response.json({ success: true, instances });
  const answers = [
    new Response(null, { status: 503 }),
    listing(other, ours),
    Response.json({ success: true }),
    listing(other),
  ];
  t.mock.method(globalThis, 'fetch', (url: string, request: Request) => {
    assert.equal(request.headers.get('Authorization'), 'Bearer test-cleanup');
    calls.push(`${request.method} ${url}`);
    return answers.shift();
  });
  const { invite } = await flight();
  const until = async (asked: number) => {
    await lease('DELETE');
    await eventually(() => calls.length >= asked);
  };
  await until(1);
  assert.equal((await signal(`guest-${invite}`)).status, 410);
  await until(3);
  assert.notEqual((await lease()).deadline, undefined);
  await until(4);
  await eventually(async () => (await lease()).deadline === undefined);
  const list = 'GET https://console.vast.ai/api/v1/instances/';
  const destroy = 'DELETE https://console.vast.ai/api/v0/instances/12/';
  assert.deepEqual(calls, [list, list, destroy, list]);
});
