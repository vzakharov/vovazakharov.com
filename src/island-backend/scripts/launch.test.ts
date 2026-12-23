import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { it } from 'node:test';

import { fixture, recipient, target } from './launch.fixture.ts';
import { sshTarget } from './lib/desktop.ts';
import { choose } from './lib/vast.ts';

const offer = {
  verification: 'verified',
  vms_enabled: true,
  rentable: true,
  rented: false,
  num_gpus: 1,
  gpu_name: 'RTX 3080 Ti',
  geolocation: 'Germany, DE',
  direct_port_count: 12,
  disk_space: 80,
  reliability: 0.99,
  duration: 3600,
  id: 17,
  dph_total: 0.23,
};
const origin = 'https://island-flights.example.workers.dev';
const invite = randomUUID();
const gone = { success: true, instances: [] };
const label = `island-88-${'a'.repeat(24)}`;

const deploy = [
  gone,
  gone,
  { success: true, result: { subdomain: 'example' } },
  { invite: null },
];
const offers = { offers: [offer] };
const armed = { deadline: 2_800_000, invite: null };
const boot = [
  ...deploy,
  offers,
  armed,
  { success: true, new_contract: 21 },
  'boot',
];
const sent = { success: true, result: { queued: [recipient] } };

it('selects only the cheapest eligible on-demand desktop strictly under the cap', () => {
  for (const bad of [
    { dph_total: 0.5 },
    { geolocation: 'US' },
    { num_gpus: 2 },
    { is_bid: true },
    { verification: 'unknown' },
    { vms_enabled: false },
    { is_vm_deverified: true },
    { disk_space: 74 },
    { duration: 1799 },
    { rented: true },
    { id: 1.2 },
    { direct_port_count: 6 },
  ])
    assert.equal(choose([{}, { ...offer, ...bad }]), undefined);
  assert.equal(
    choose([offer, { ...offer, gpu_name: 'RTX_3080_Ti', dph_total: 0.2 }])
      ?.dph_total,
    0.2,
  );
});

it('lists all missing or invalid settings without exposing values or starting work', async (t) => {
  const f = fixture(t);
  f.env['VAST_API_KEY'] = '';
  f.env['ISLAND_SSH_KEY'] = '   ';
  f.env['ISLAND_EMAIL_FROM'] = 'private-invalid-value';
  await assert.rejects(f.run(), {
    name: 'FlightError',
    message:
      'Missing or invalid flight settings: VAST_API_KEY, ISLAND_EMAIL_FROM, ISLAND_SSH_KEY',
  });
  assert.deepEqual(f.calls, []);
  assert.deepEqual(f.commands, []);
  assert.deepEqual(f.log, []);
});

it('can clean up with only the runner metadata and Vast key', async (t) => {
  const f = fixture(t);
  for (const name of Object.keys(f.env)) {
    if (name.startsWith('ISLAND_') || name.startsWith('CLOUDFLARE_'))
      delete f.env[name];
  }
  f.env['FLIGHT_MODE'] = 'cleanup';
  delete f.env['VAST_CLEANUP_KEY'];
  writeFileSync(f.state, JSON.stringify({ label }));
  f.responses.push(gone, gone, gone);
  await f.run();
  assert.deepEqual(
    f.calls,
    Array.from({ length: 3 }, () => 'GET /api/v1/instances/'),
  );
  assert.deepEqual(f.commands, []);
});

it('never gives the launcher key to the shutdown Worker', async (t) => {
  const f = fixture(t);
  f.env['VAST_CLEANUP_KEY'] = f.env['VAST_API_KEY'];
  f.responses.push(gone);
  await assert.rejects(f.run(), /separate VAST_CLEANUP_KEY/);
  assert.deepEqual(f.calls, ['GET /api/v1/instances/']);
  assert.equal(f.commands.length, 1);
});

it('deploys with the Island router and checks mail and offers without ordering', async (t) => {
  const f = fixture(t);
  f.env['FLIGHT_MODE'] = 'check';
  f.responses.push(...deploy, sent, offers);
  await f.run();
  const path = f.commands
    .flat()
    .find((arg) => arg.endsWith('backends/island/wrangler.jsonc'));
  assert.ok(path !== undefined && existsSync(path));
  assert.equal(f.messages.length, 1);
  assert.equal(f.calls.at(-1), 'POST /api/v0/bundles/');
  assert.equal(
    f.calls.some((call) => call.startsWith('PUT')),
    false,
  );
  assert.equal(existsSync(f.state), false);
  assert.equal(f.responses.length, 0);
});

it('blocks deployment when another flight exists', async (t) => {
  const f = fixture(t);
  f.responses.push({ success: true, instances: [{ id: 7, label }] });
  await assert.rejects(f.run(), /already exists/);
  assert.equal(f.commands.length, 1);
});

it('blocks an incomplete list of instances', async (t) => {
  const f = fixture(t);
  f.responses.push({ ...gone, next_token: 'more' });
  await assert.rejects(f.run(), {
    message: 'The full Vast instance list answered something unexpected',
  });
  assert.equal(f.commands.length, 1);
});

it('does not order without a valid shutdown alarm', async (t) => {
  const f = fixture(t);
  f.responses.push(...deploy, offers, { ...armed, deadline: 123 });
  await assert.rejects(f.run(), /shutdown time/);
  assert.equal(f.calls.at(-1), 'POST /lease');
  assert.equal(existsSync(f.state), false);
});

it('keeps the watchdog armed and never repeats a lost order', async (t) => {
  const f = fixture(t);
  f.responses.push(...deploy, offers, armed, new Error('private'));
  await assert.rejects(f.run(), { message: 'The Vast order did not answer' });
  assert.equal(f.calls.at(-1), 'PUT /api/v0/asks/17/');
  assert.equal(f.calls.filter((call) => call.startsWith('PUT')).length, 1);
  assert.match(readFileSync(f.state, 'utf8'), /island-88-[\da-f]{24}/);
});

it('bundles the native sender modules and emails only after readiness, then shuts down', async (t) => {
  const f = fixture(t);
  f.responses.push(...boot, armed, { ...armed, invite }, sent, armed);
  await f.run();
  const bundle = f.commands.find(([cmd]) => cmd === 'tar');
  assert.ok(bundle);
  assert.deepEqual(
    bundle.filter((arg) => arg.endsWith('.py')),
    ['native.py', 'sender.py', 'peers.py'],
  );
  assert.ok(
    bundle.includes('desktop.sh') &&
      bundle.includes('out') &&
      bundle.includes('hostkey'),
  );
  assert.ok(!bundle.includes('identity'));
  assert.ok(!f.log.join('').includes(invite));
  assert.ok((f.messages[0] ?? '').includes(`${origin}/#${invite}`));
  const message = f.messages[0] ?? '';
  assert.ok(message.includes('Island is ready · fly until 00:46 UTC'));
  assert.ok(message.includes('The GPU shuts down at 00:46 UTC.'));
  assert.deepEqual(f.sleeps, [10_000, 4000, 1_783_000]);
  assert.equal(f.calls.at(-1), 'DELETE /lease');
});

it('closes the lease immediately when mail is rejected', async (t) => {
  const f = fixture(t);
  f.responses.push(
    ...boot,
    { ...armed, invite },
    { success: true, result: { queued: [] } },
    armed,
  );
  await assert.rejects(f.run(), /Email was not accepted/);
  assert.equal(f.calls.at(-1), 'DELETE /lease');
  assert.deepEqual(f.sleeps, [10_000]);
});

it('only destroys the exact rental and verifies absence after a lost response', async (t) => {
  const f = fixture(t);
  f.env['FLIGHT_MODE'] = 'cleanup';
  writeFileSync(f.state, JSON.stringify({ label }));
  const other = { id: 11, label: `${label}a` };
  const removed = { success: true, instances: [other] };
  f.responses.push(
    { success: true, instances: [other, { id: 12, label }] },
    new Error('lost'),
    removed,
    removed,
    removed,
  );
  await f.run();
  assert.deepEqual(
    f.calls.filter((call) => call.startsWith('DELETE')),
    ['DELETE /api/v0/instances/12/'],
  );
  assert.equal(f.responses.length, 0);
});

it('refuses cleanup state from another run', async (t) => {
  const f = fixture(t);
  f.env['FLIGHT_MODE'] = 'cleanup';
  f.env['GITHUB_RUN_ID'] = '89';
  writeFileSync(f.state, JSON.stringify({ label }));
  await assert.rejects(f.run(), /cleanup identity/);
  assert.equal(f.calls.length, 0);
});

it('uses the direct SSH port and rejects nonpublic addresses', () => {
  assert.ok(sshTarget(target, '.').includes('2244'));
  for (const ip of [
    '127.0.0.1',
    '169.254.169.254',
    '10.1.2.3',
    '192.168.0.1',
    '::1',
    'example.com',
  ])
    assert.throws(() => sshTarget({ ...target, public_ipaddr: ip }, '.'));
});

const empty = { offers: [] };
const uk = {
  ...offer,
  id: 18,
  geolocation: 'United Kingdom, GB',
  dph_total: 0.2,
};

it('prefers nearby GPUs and checks UK availability with the same limits', () => {
  assert.equal(choose([uk, offer])?.id, offer.id);
  assert.equal(choose([uk])?.id, uk.id);
  assert.equal(choose([{ ...uk, dph_total: 0.5 }]), undefined);
});

it('checks once and warns when there is no inventory', async (t) => {
  const f = fixture(t);
  f.env['FLIGHT_MODE'] = 'check';
  f.responses.push(...deploy, sent, empty);
  await f.run();
  assert.ok(f.log.some((line) => line.startsWith('::warning::')));
  assert.deepEqual(f.sleeps, []);
});

it('starts the full lease after waiting and never retries a lost UK order', async (t) => {
  const f = fixture(t);
  f.responses.push(
    ...deploy,
    empty,
    { offers: [uk] },
    gone,
    { ...armed, deadline: armed.deadline + 60_000 },
    new Error('private'),
  );
  await assert.rejects(f.run(), { message: 'The Vast order did not answer' });
  assert.deepEqual(f.sleeps, [60_000]);
  assert.deepEqual(f.calls.slice(-4), [
    'POST /api/v0/bundles/',
    'GET /api/v1/instances/',
    'POST /lease',
    'PUT /api/v0/asks/18/',
  ]);
});

it('stops after thirty empty searches without arming a lease or ordering', async (t) => {
  const f = fixture(t);
  f.responses.push(...deploy, ...Array.from({ length: 30 }, () => empty));
  await assert.rejects(f.run(), /No eligible/);
  assert.equal(f.responses.length, 0);
  assert.equal(f.sleeps.length, 29);
  assert.equal(f.calls.includes('POST /lease'), false);
  assert.equal(existsSync(f.state), false);
});

it('checks for other rentals again after waiting', async (t) => {
  const f = fixture(t);
  f.responses.push(...deploy, empty, offers, {
    success: true,
    instances: [{ id: 8, label }],
  });
  await assert.rejects(f.run(), /already exists/);
  assert.equal(f.calls.includes('POST /lease'), false);
  assert.equal(existsSync(f.state), false);
});

for (const mode of ['check', 'launch'])
  it(`does not retry or hide provider errors in ${mode} mode`, async (t) => {
    const f = fixture(t);
    f.env['FLIGHT_MODE'] = mode;
    f.responses.push(...deploy);
    if (mode === 'check') f.responses.push(sent);
    f.responses.push(new Error('private'));
    await assert.rejects(f.run(), {
      message: 'The Vast search did not answer',
    });
    assert.deepEqual(f.sleeps, []);
  });
