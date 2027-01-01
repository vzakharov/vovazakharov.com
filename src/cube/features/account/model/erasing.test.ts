import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';
import { setImmediate } from 'node:timers/promises';

import { pick } from '@/kernel/shared/lib/collections';

<<<<<<< HEAD
import { forgetRequestSchema } from '@/cube/shared/backend-protocol';
=======
import {
  FORGET_PATH,
  forgetRequestSchema,
} from '@/cube/shared/backend-protocol';
>>>>>>> 23d235f0d93fcb5334b2fbb6d716adeec7fa607b
import { keeping } from '@/cube/shared/keeping';
import { room, roomsOf } from '@/cube/shared/keeping/index.test-only';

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
import { fakeGoogle, TOKEN } from './google.test-kit';

const ME = { id: 'p'.repeat(43), session: 'claims.mac' };
const KEPT = 'cube.player';

const stored = new Map([[KEPT, JSON.stringify(ME)]]);
const page = {
  origin: 'https://cube.test',
  hash: '',
  search: '',
  pathname: '/cube',
};

/** Google's window: whether the player takes their time in it, and what became of it. */
const popup = { isSlow: false, closed: 0, unheard: 0 };

/** The window comes back from Google. */
const comeBack = (): void => {
  relayGoogle(localStorage, () => {
    popup.unheard += 1;
  });
};

/** Opens Google's window, which comes back with a code once sent there, unless the player is slow. */
const open = (): object => ({
  close: () => {
    popup.closed += 1;
  },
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
        if (!popup.isSlow) comeBack();
        return true;
      },
    },
  ),
});

const nothing = (): void => undefined;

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

/** Google with the player's folder full, and before it the Worker, answering `/forget` with `status`. */
function services() {
  const google = fakeGoogle();
  google.folder.set('local-kept.json', '{}').set('local-cube.json', '{}');
  const behind = globalThis.fetch;
  const told: unknown[] = [];
  /** `meanwhile` is called as the Worker answers, which has by then turned the session away. */
  const forgetting = { status: 204, meanwhile: nothing };
  mock.method(
    globalThis,
    'fetch',
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = new Request(input, init);
      if (new URL(request.url).pathname !== FORGET_PATH) return behind(request);
      google.changes.push('forget');
      told.push(forgetRequestSchema.parse(await request.json()));
      forgetting.meanwhile();
      return new Response(null, pick(forgetting, 'status'));
    },
  );
  return { google, told, forgetting };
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

/** Settles once Google's window is sent to Google. */
async function askedOfGoogle(): Promise<void> {
  if (page.search !== '') return;
  await setImmediate();
  await askedOfGoogle();
}

boot();

describe('deleting the player’s data', () => {
  beforeEach(async () => {
    renew(ME);
    await keeping.see([room(1)]);
    beginErase();
  });

  afterEach(() => {
    mock.restoreAll();
  });

  it('closes Google’s window once cancelled, and has one finished all the same say it was for nothing', async () => {
    const { google } = services();
    popup.isSlow = true;
    page.search = '';
    confirmErase();
    await askedOfGoogle();
    assert.deepEqual(heldNow().step, { at: 'google' });
    cancel();
    assert.deepEqual(heldNow().step, { at: 'idle' });
    assert.equal(popup.closed, 1);
    comeBack();
    assert.equal(popup.unheard, 1);
    popup.isSlow = false;
    assert.deepEqual(google.changes, []);
    assert.deepEqual(heldNow().identity, ME);
  });

  it('deletes nothing where Google’s account is not the player’s', async () => {
    const { google, forgetting } = services();
    forgetting.status = 403;
    assert.deepEqual(await erased(), { at: 'mismatched' });
    assert.deepEqual(google.changes, ['forget']);
    assert.deepEqual(heldNow().identity, ME);
    assert.deepEqual(await roomsOf(keeping), [1]);
    cancel();
    assert.deepEqual(heldNow().identity, ME);
  });

  it('keeps the key where the server failed', async () => {
    const { google, forgetting } = services();
    forgetting.status = 500;
    assert.equal((await erased()).at, 'failed');
    assert.deepEqual(google.changes, ['forget']);
    assert.deepEqual(heldNow().identity, ME);
    assert.deepEqual(await roomsOf(keeping), [1]);
  });

  it('tells the server first, and can be tried again where Drive failed', async () => {
    const { google, told, forgetting } = services();
    google.isUp = false;
    forgetting.meanwhile = () => {
      expire(ME.session);
    };
    const failed = await erased();
    assert.ok(failed.at === 'failed' && failed.intent === 'erase');
    assert.deepEqual(google.changes, ['forget']);
    assert.deepEqual(heldNow().identity, ME);
    google.isUp = true;
    assert.deepEqual(await erased(), { at: 'erased', player: ME.id });
    assert.deepEqual(google.changes, [
      'forget',
      'forget',
      'DELETE local-cube.json',
      'DELETE local-kept.json',
    ]);
    const forget = { token: TOKEN, ...pick(ME, 'session') };
    assert.deepEqual(told, [forget, forget]);
    assert.equal(heldNow().identity, null);
    assert.equal(stored.size, 0);
    assert.deepEqual((await keeping.all(ME.id))?.seen, []);
  });
});
