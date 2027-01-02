import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { encodeAddress, isPast, planted, roomKey } from '@/cube/entities/world';

import { startOf, startsItself } from './start';
import { WOKEN } from './woken-link';

const NO_QUERY = new URLSearchParams();

describe('startOf', () => {
  it('starts asleep on the shore with no fragment', async () => {
    const start = await startOf(NO_QUERY, '');
    assert.equal(start?.ashore, 'asleep');
    assert.equal(start.resumable, true);
  });

  it('starts awake on the shore at #awake', async () => {
    const start = await startOf(NO_QUERY, 'awake');
    assert.equal(start?.ashore, 'awake');
    assert.equal(start.resumable, true);
    assert.equal(start.pose.n, 1);
  });

  it('goes on from where its player is at #train, which is no place', async () => {
    const start = await startOf(NO_QUERY, 'train');
    assert.equal(start?.ashore, 'asleep');
    assert.equal(start.aboard, undefined);
    assert.equal(startsItself(NO_QUERY, 'train'), true);
  });

  it('resumes inside at an address the fragment spells', async () => {
    const at = { n: 1, x: 0n, y: 0n, u: 0.25, v: 0.75, yaw: 0, elevation: 0 };
    const fragment = await encodeAddress(planted, { hatch: null, at });
    const start = await startOf(NO_QUERY, fragment);
    assert.equal(start?.ashore, null);
    assert.equal(start.pose.n, 1);
    assert.ok(Math.abs(start.pose.u - 0.25) < 0.01);
  });

  it('resumes in front of a slanted wall that has closed over the place', async () => {
    const room = { n: 7, x: 3n, y: 8n };
    const at = { ...room, u: 0.9, v: 0.1, yaw: 0, elevation: 0 };
    const fragment = await encodeAddress(planted, { hatch: null, fell: 1, at });
    const { pose } = (await startOf(NO_QUERY, fragment)) ?? {};
    assert.ok(pose !== undefined && isPast(at, 3) && !isPast(pose, 3));
    assert.equal(roomKey(pose), roomKey(room));
  });

  it('leads nowhere from a fragment that spells nothing', async () => {
    assert.equal(await startOf(NO_QUERY, 'not-an-address'), null);
    assert.equal(await startOf(NO_QUERY, 'Awake'), null);
  });

  it('starts inside on the floor a cheat names, whatever the fragment', async () => {
    const start = await startOf(
      new URLSearchParams({ cheated_to: '2' }),
      'awake',
    );
    assert.equal(start?.ashore, null);
    assert.equal(start.pose.n, 2);
    assert.equal(start.resumable, false);
  });
});

describe('startsItself', () => {
  it('leaves a bare /cube to the start menu', () => {
    assert.equal(startsItself(NO_QUERY, ''), false);
  });

  it('leaves a push’s link to the menu, till the world says where it leads', async () => {
    assert.equal(startsItself(NO_QUERY, WOKEN), false);
    const start = await startOf(NO_QUERY, WOKEN);
    assert.equal(start?.ashore, 'asleep');
  });

  it('passes the menu by for a script, a cheat or a fragment', () => {
    assert.equal(startsItself(new URLSearchParams('play'), ''), true);
    assert.equal(
      startsItself(new URLSearchParams({ cheated_to: '3' }), ''),
      true,
    );
    assert.equal(startsItself(NO_QUERY, 'awake'), true);
  });
});
