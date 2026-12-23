import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';

import { FLIGHT_FPS, FLIGHT_HEIGHT } from '@/island/shared/flight-protocol';

import { fixture } from './launch.fixture.ts';
import { choose } from './lib/vast.ts';

const gpu = {
  verification: 'verified',
  vms_enabled: false,
  rentable: true,
  rented: false,
  num_gpus: 1,
  gpu_name: 'RTX 3080',
  geolocation: 'Germany, DE',
  direct_port_count: 12,
  disk_space: 24,
  cpu_cores_effective: 3.84,
  reliability: 0.99,
  duration: 3600,
  id: 24,
  dph_total: 0.18,
};
const vm = {
  ...gpu,
  vms_enabled: true,
  disk_space: 75,
  id: 75,
  dph_total: 0.41,
};
const gone = { success: true, instances: [] };
const deploy = [
  gone,
  gone,
  { success: true, result: { subdomain: 'example' } },
  { invite: null },
];
const armed = { deadline: 2_800_000, invite: null };
const ordered = { success: true, new_contract: 21 };
const ready = { ...armed, invite: randomUUID() };
const sent = { success: true, result: { queued: ['guest@example.com'] } };
const box = { offers: [gpu] };

it('uses a smaller disk while retaining CPU, GPU, price and trust constraints', () => {
  assert.equal(choose([gpu], 'container')?.host, 'container');
  assert.equal(choose([gpu], 'vm'), undefined);
  for (const change of [
    { cpu_cores_effective: 2 },
    { disk_space: 23 },
    { verification: 'unknown' },
    { num_gpus: 2 },
    { dph_total: 0.5 },
    { is_bid: true },
    { gpu_name: 'Unknown' },
  ])
    assert.equal(choose([{ ...gpu, ...change }], 'container'), undefined);
});

it('prefers the nearby container and sends only the renderer bundle', async (t) => {
  const f = fixture(t);
  delete f.env['FLIGHT_HOST'];
  f.responses.push(...deploy, box, armed, ordered, 'boot', ready, sent, armed);
  await f.run();
  const search = f.requests[f.calls.indexOf('POST /api/v0/bundles/')];
  assert.ok(
    search !== null && typeof search === 'object' && !('vms_enabled' in search),
  );
  assert.equal('allocated_storage' in search && search.allocated_storage, 24);
  const order = f.requests[f.calls.indexOf('PUT /api/v0/asks/24/')];
  assert.ok(order !== null && typeof order === 'object' && !('vm' in order));
  assert.equal('disk' in order && order.disk, 24);
  assert.match(JSON.stringify(order), /graphics,video,display/);
  assert.doesNotMatch(
    JSON.stringify(order),
    /ISLAND|HOST_KEY|VAST_API|ssh_key/,
  );
  const archive = f.commands.find(([cmd]) => cmd === 'tar');
  assert.ok(
    archive?.includes('container.sh') === true && !archive.includes('identity'),
  );
  assert.ok(
    f.commands.some(
      (args) => args.at(-1)?.endsWith('workers.dev container 720') === true,
    ),
  );
  assert.equal(f.messages.length, 1);
  assert.ok(f.log.includes('Software H.264 video check passed'));
});

it('prefers a nearby VM over a UK container and uses its verified disk and VM offer', async (t) => {
  const f = fixture(t);
  f.env['FLIGHT_HOST'] = 'auto';
  f.responses.push(
    ...deploy,
    { offers: [{ ...gpu, geolocation: 'GB' }] },
    { offers: [vm] },
    armed,
    ordered,
    'boot',
    ready,
    sent,
    armed,
  );
  await f.run();
  const order = f.requests[f.calls.indexOf('PUT /api/v0/asks/75/')];
  assert.ok(
    order !== null &&
      typeof order === 'object' &&
      'vm' in order &&
      order.vm === true,
  );
  assert.equal('disk' in order && order.disk, 75);
  assert.equal(f.calls.filter((c) => c.startsWith('PUT')).length, 1);
});

it('can fall back to a VM when container inventory is empty', async (t) => {
  const f = fixture(t);
  f.env['FLIGHT_HOST'] = 'auto';
  f.env['FLIGHT_MODE'] = 'check';
  f.responses.push(...deploy, sent, { offers: [] }, { offers: [vm] });
  await f.run();
  assert.ok(f.log.includes('Nearby vm available'));
  assert.ok(!f.calls.some((c) => c.startsWith('PUT')));
});

it('attaches only a public SSH key to the ordered container after a failed connection', async (t) => {
  const f = fixture(t);
  f.env['FLIGHT_HOST'] = 'container';
  f.failures.firstConnection = true;
  f.responses.push(
    ...deploy,
    box,
    armed,
    ordered,
    'boot',
    { success: true },
    'boot',
    ready,
    sent,
    armed,
  );
  await f.run();
  assert.deepEqual(
    f.requests[f.calls.indexOf('POST /api/v0/instances/21/ssh')],
    { ssh_key: 'ssh-ed25519 test-public' },
  );
  assert.equal(f.messages.length, 1);
});

for (const [status, stage] of [
  [41, 'checking NVIDIA Vulkan support'],
  [44, 'connecting the browser to the local video sender'],
  [46, 'requesting a hardware WebGPU adapter'],
  [47, 'initializing the Island scene in Real mode'],
  [45, 'capturing and decoding an H.264 frame'],
] as const) {
  it(`cleans up after failure while ${stage} without mailing or renting twice`, async (t) => {
    const f = fixture(t);
    f.env['FLIGHT_HOST'] = 'auto';
    f.failures.startup = status;
    f.responses.push(...deploy, box, armed, ordered, 'boot', armed);
    await assert.rejects(f.run(), {
      message: `Renderer startup failed while ${stage}. No second rental requested.`,
    });
    assert.deepEqual(f.messages, []);
    assert.equal(f.calls.at(-1), 'DELETE /lease');
    assert.equal(f.calls.filter((c) => c.startsWith('PUT')).length, 1);
  });
}

it('rejects unknown host and height choices before deployment', async (t) => {
  const f = fixture(t);
  f.env['FLIGHT_HOST'] = 'custom';
  f.env['FLIGHT_HEIGHT'] = '1080';
  await assert.rejects(f.run(), /FLIGHT_HOST, FLIGHT_HEIGHT/);
  assert.deepEqual(f.calls, []);
});

it('starts the renderer at the height asked for', async (t) => {
  const f = fixture(t);
  f.env['FLIGHT_HOST'] = 'container';
  f.env['FLIGHT_HEIGHT'] = '1440';
  f.responses.push(...deploy, box, armed, ordered, 'boot', ready, sent, armed);
  await f.run();
  assert.ok(
    f.commands.some(
      (args) => args.at(-1)?.endsWith(' container 1440') === true,
    ),
  );
});

it('offers only what the sender can send, before a machine is rented to find out', () => {
  const sender = readFileSync(new URL('sender.py', import.meta.url), 'utf8');
  const [, ceilings = ''] = /^CEILINGS = {(.*)}$/m.exec(sender) ?? [];
  const heights = [...ceilings.matchAll(/(\d+):/g)].map(([, height]) => height);
  assert.deepEqual(heights, FLIGHT_HEIGHT.unwrap().options);
  assert.match(sender, new RegExp(`^FPS = ${FLIGHT_FPS}$`, 'm'));
});

it('waits for the SSH service without attaching a key on a refused connection', async (t) => {
  const f = fixture(t);
  f.env['FLIGHT_HOST'] = 'container';
  f.failures.firstConnection = true;
  f.failures.refused = true;
  f.responses.push(
    ...deploy,
    box,
    armed,
    ordered,
    'boot',
    'boot',
    ready,
    sent,
    armed,
  );
  await f.run();
  assert.ok(!f.calls.some((c) => c.endsWith('/ssh')));
  assert.equal(f.messages.length, 1);
});
