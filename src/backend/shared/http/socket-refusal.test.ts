import assert from 'node:assert/strict';
import { it } from 'node:test';

import { socketRefusal } from './socket-refusal';

const Origin = 'https://ours.example';

const knock = (headers: Record<string, string>, method = 'GET') =>
  socketRefusal({ method, headers: new Headers(headers) }, new Set([Origin]));

it('admits only an upgrade from a page of ours', () => {
  assert.equal(knock({ Origin, Upgrade: 'WebSocket' }), undefined);
  assert.equal(knock({ Upgrade: 'websocket' }), 403);
  assert.equal(
    knock({ Origin: 'https://theirs.example', Upgrade: 'websocket' }),
    403,
  );
  assert.equal(knock({ Origin }), 426);
  assert.equal(knock({ Origin, Upgrade: 'websocket' }, 'POST'), 426);
});
