import assert from 'node:assert/strict';
import { it } from 'node:test';

import { backendOf, worldOf } from './backend';

for (const [backend, world] of [
  ['https://cube-backend.vzakharov-c7b.workers.dev', 'live'],
  ['https://cube-backend-preview.vzakharov-c7b.workers.dev', 'preview'],
  ['https://cube-backend-preview2.vzakharov-c7b.workers.dev', 'preview2'],
  ['https://cube-backend-preview3.vzakharov-c7b.workers.dev', 'preview3'],
  ['http://localhost:8787', 'local'],
  [
    'http://localhost:8787/?https://cube-backend.vzakharov-c7b.workers.dev',
    'local',
  ],
] as const)
  it(`${backend} holds the world ${world}`, () => {
    assert.equal(worldOf(backend), world);
    if (world !== 'local') assert.equal(backendOf(world), backend);
  });

it('no Worker is known to hold a world of no such name', () => {
  assert.throws(() => backendOf('local'), /local/);
  assert.throws(() => backendOf('elsewhere'), /elsewhere/);
});
