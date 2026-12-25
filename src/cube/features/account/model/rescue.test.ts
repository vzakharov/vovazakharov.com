import assert from 'node:assert/strict';
import { afterEach, describe, it, mock } from 'node:test';

import {
  random32,
  REFUSAL,
  SESSION_REQUEST,
} from '@/cube/shared/backend-protocol';

import { boot, heldNow, signIn, subscribe } from './account';
import { relayGoogle } from './google';
import { fakeGoogle } from './google.test-kit';

const stored = new Map<string, string>();
const page = {
  origin: 'https://cube.test',
  hash: '',
  search: '',
  pathname: '/cube',
};

const nothing = (): void => undefined;

/** The window comes back from Google. */
const comeBack = (): void => {
  relayGoogle(localStorage, () => {
    throw new Error('Nobody waits');
  });
};

/** Opens Google's window, which comes back with a code once sent there. */
const open = (): object => ({
  close: nothing,
  location: new Proxy(
    { href: '' },
    {
      set: (_, name, address: string) => {
        assert.equal(name, 'href');
        const { searchParams } = new URL(address);
        page.search = `?${new URLSearchParams({
          code: 'a-code',
          state: searchParams.get('state') ?? '',
        })}`;
        comeBack();
        return true;
      },
    },
  ),
});

/** What of a browser the account needs. */
const BROWSER = {
  reportError: (error: unknown): never => {
    throw error;
  },
  window: { open, close: nothing },
  location: page,
  document: { addEventListener: nothing },
  addEventListener: nothing,
  removeEventListener: nothing,
  history: { replaceState: nothing },
  localStorage: {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, text: string) => stored.set(key, text),
    removeItem: (key: string) => stored.delete(key),
  },
};
for (const [name, value] of Object.entries(BROWSER))
  Object.defineProperty(globalThis, name, { value, configurable: true });

const [OLD, NEW] = [random32(), random32()];
const PLAYER = 'p'.repeat(43);
const fileOf = (key: string): string => JSON.stringify({ key });

/** Google with `folder` in Drive, and a Worker admitting `good` alone. */
function services(folder: Record<string, string>, good: string) {
  const google = fakeGoogle();
  for (const [name, text] of Object.entries(folder))
    google.folder.set(name, text);
  const behind = globalThis.fetch;
  const offered: string[] = [];
  mock.method(
    globalThis,
    'fetch',
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = new Request(input, init);
      if (new URL(request.url).pathname !== '/session') return behind(request);
      const { key } = SESSION_REQUEST.parse(await request.json());
      offered.push(key);
      return key === good
        ? Response.json({ publicId: PLAYER, session: 'claims.mac' })
        : Response.json(REFUSAL.parse({ reason: 'retired' }), { status: 403 });
    },
  );
  return { google, offered };
}

/** Signs in through Google; settles once the player is in or turned away. */
async function signedIn(): Promise<void> {
  signIn();
  return new Promise((resolve) => {
    const stop = subscribe(() => {
      const { at } = heldNow().step;
      if (at === 'google' || at === 'busy') return;
      stop();
      resolve();
    });
  });
}

boot();

describe('signing in where Drive holds a key under the live name', () => {
  afterEach(() => {
    mock.restoreAll();
  });

  it('makes it this world’s own once admitted, and leaves the live file be', async () => {
    const { google } = services(
      { 'cube.json': fileOf(OLD), 'local-cube.json': fileOf(NEW) },
      OLD,
    );
    await signedIn();
    assert.equal(heldNow().identity?.id, PLAYER);
    assert.equal(google.folder.get('local-cube.json'), fileOf(OLD));
    assert.equal(google.folder.get('cube.json'), fileOf(OLD));
    assert.ok(!google.changes.some((change) => change.endsWith(' cube.json')));
  });

  it('goes the ordinary way the next time', async () => {
    const { google, offered } = services(
      { 'cube.json': fileOf(OLD), 'local-cube.json': fileOf(OLD) },
      OLD,
    );
    await signedIn();
    assert.deepEqual(offered, [OLD]);
    assert.ok(!google.changes.some((change) => change.endsWith('cube.json')));
  });

  it('signs in by this world’s own where it is refused', async () => {
    const { google, offered } = services(
      { 'cube.json': fileOf(OLD), 'local-cube.json': fileOf(NEW) },
      NEW,
    );
    await signedIn();
    assert.deepEqual(offered, [OLD, NEW]);
    assert.equal(heldNow().step.at, 'idle');
    assert.equal(google.folder.get('local-cube.json'), fileOf(NEW));
    assert.equal(google.folder.get('cube.json'), fileOf(OLD));
  });
});
