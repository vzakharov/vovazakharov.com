import assert from 'node:assert/strict';
import { it } from 'node:test';

import { worldOf } from './index';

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
  });
