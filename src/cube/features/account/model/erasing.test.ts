import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';

import { pick } from '@/kernel/shared/lib/collections';

import { FORGET_REQUEST } from '@/cube/shared/backend-protocol';

import {
  beginErase,
  boot,
  cancel,
  confirmErase,
  expire,
  heldNow,
  renew,
  type SignInStep,
  subscribe,
} from './account';
import { relayGoogle } from './google';

const ME = { id: 'p'.repeat(43), session: 'claims.mac' };
const KEPT = 'cube.player';

const stored = new Map([[KEPT, JSON.stringify(ME)]]);
const page = { origin: 'https://cube.test', hash: '', pathname: '/cube' };

/** Google's window, which comes back at once with a token for the cube. */
function open(address: string): object {
  const { searchParams } = new URL(address);
  const granted = new URLSearchParams({ access_token: 'drive-token' });
  for (const name of ['state', 'scope'])
    granted.set(name, searchParams.get(name) ?? '');
  // The cube listens for the answer only once the window is open.
  setImmediate(() => {
    page.hash = `#${granted}`;
    relayGoogle();
  });
  return {};
}

const nothing = (): void => undefined;

/** What of a browser the account needs. */
const BROWSER = {
  window: { open, close: nothing },
  location: page,
  history: { replaceState: nothing },
  localStorage: {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, text: string) => stored.set(key, text),
    removeItem: (key: string) => stored.delete(key),
  },
};
for (const [name, value] of Object.entries(BROWSER))
  Object.defineProperty(globalThis, name, { value, configurable: true });

/** The statuses the Worker and Drive answer with, and what was asked of each, in order. */
function services() {
  const status = { forget: 204, drive: 204 };
  const asked: string[] = [];
  const told: unknown[] = [];
  /** Called as the Worker answers, which has by then turned the session away. */
  const forgetting = { meanwhile: nothing };
  mock.method(
    globalThis,
    'fetch',
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = new Request(input, init);
      const { pathname } = new URL(request.url);
      if (pathname === '/forget') {
        asked.push('forget');
        told.push(FORGET_REQUEST.parse(await request.json()));
        forgetting.meanwhile();
        return new Response(null, { status: status.forget });
      }
      if (request.method !== 'DELETE')
        return Response.json({ files: [{ id: 'cube-json' }] });
      asked.push('drive');
      return new Response(null, { status: status.drive });
    },
  );
  return { status, asked, told, forgetting };
}

/** Confirms the deletion; the step it comes to. */
async function erased(): Promise<SignInStep> {
  confirmErase();
  return new Promise((resolve) => {
    const stop = subscribe(() => {
      const { step } = heldNow();
      if (step.at === 'google' || step.at === 'busy') return;
      stop();
      resolve(step);
    });
  });
}

boot();

describe('deleting the player’s data', () => {
  beforeEach(() => {
    renew(ME);
    beginErase();
  });

  afterEach(() => {
    mock.restoreAll();
  });

  it('deletes nothing where Google’s account is not the player’s', async () => {
    const { status, asked } = services();
    status.forget = 403;
    assert.deepEqual(await erased(), { at: 'mismatched' });
    assert.deepEqual(asked, ['forget']);
    assert.deepEqual(heldNow().identity, ME);
    cancel();
    assert.deepEqual(heldNow().identity, ME);
  });

  it('keeps the key where the server failed', async () => {
    const { status, asked } = services();
    status.forget = 500;
    assert.equal((await erased()).at, 'failed');
    assert.deepEqual(asked, ['forget']);
    assert.deepEqual(heldNow().identity, ME);
  });

  it('tells the server first, and can be tried again where Drive failed', async () => {
    const { status, asked, told, forgetting } = services();
    status.drive = 500;
    forgetting.meanwhile = () => {
      expire(ME.session);
    };
    const failed = await erased();
    assert.ok(failed.at === 'failed' && failed.intent === 'erase');
    assert.deepEqual(asked, ['forget', 'drive']);
    assert.deepEqual(heldNow().identity, ME);
    status.drive = 204;
    assert.deepEqual(await erased(), { at: 'erased' });
    assert.deepEqual(asked, ['forget', 'drive', 'forget', 'drive']);
    const forget = { token: 'drive-token', ...pick(ME, 'session') };
    assert.deepEqual(told, [forget, forget]);
    assert.equal(heldNow().identity, null);
    assert.equal(stored.has(KEPT), false);
  });
});
