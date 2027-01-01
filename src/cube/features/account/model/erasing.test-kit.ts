/**
 * A page with a player signed in, and Google and the Worker for them to delete
 * their data through. The page has one account, so a test file sees one
 * deletion through and no more: nobody is signed in after it.
 */
import assert from 'node:assert/strict';
import { mock } from 'node:test';
import { setImmediate } from 'node:timers/promises';

import { pick } from '@/kernel/shared/lib/collections';

import {
  FORGET_PATH,
  forgetRequestSchema,
} from '@/cube/shared/backend-protocol';
import { keeping } from '@/cube/shared/keeping';
import { room } from '@/cube/shared/keeping/index.test-only';

import {
  beginErase,
  boot,
  confirmErase,
  heldNow,
  renew,
  type SignInStep,
  subscribe,
} from './account';
import { relayGoogle } from './google';
import { fakeGoogle } from './google.test-kit';

/** Who is signed in on the page. */
export const ME = { id: 'p'.repeat(43), session: 'claims.mac' };
const KEPT = 'cube.player';

/** What the browser keeps, `ME` signed in from the start. */
export const stored = new Map([[KEPT, JSON.stringify(ME)]]);
/** The page's address, as Google's window has it. */
export const page = {
  origin: 'https://cube.test',
  hash: '',
  search: '',
  pathname: '/cube',
};

/** Google's window: whether the player takes their time in it, and what became of it. */
export const popup = { isSlow: false, closed: 0, unheard: 0 };

/** The window comes back from Google. */
export const comeBack = (): void => {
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

/** Google with the player's folder full, and before it the Worker, answering `/forget` as `forgetting` has it. */
export function services() {
  const google = fakeGoogle();
  google.folder.set('local-kept.json', '{}').set('local-cube.json', '{}');
  const behind = globalThis.fetch;
  const told: unknown[] = [];
  /** `meanwhile` is called as the Worker answers, which has by then turned the session away. */
  const forgetting = { status: 200, isBegunAnew: false, meanwhile: nothing };
  mock.method(
    globalThis,
    'fetch',
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = new Request(input, init);
      if (new URL(request.url).pathname !== FORGET_PATH) return behind(request);
      google.changes.push('forget');
      told.push(forgetRequestSchema.parse(await request.json()));
      forgetting.meanwhile();
      return Response.json(
        pick(forgetting, 'isBegunAnew'),
        pick(forgetting, 'status'),
      );
    },
  );
  return { google, told, forgetting };
}

/** Has `act` start something on the page; the step it comes to. */
export async function settled(act: () => void): Promise<SignInStep> {
  act();
  return new Promise((resolve) => {
    const stop = subscribe(() => {
      const { step } = heldNow();
      if (step.at === 'google' || step.at === 'busy') return;
      stop();
      resolve(step);
    });
  });
}

/** Confirms the deletion; the step it comes to. */
export const erased = async (): Promise<SignInStep> => settled(confirmErase);

/** Settles once Google's window is sent to Google. */
export async function askedOfGoogle(): Promise<void> {
  if (page.search !== '') return;
  await setImmediate();
  await askedOfGoogle();
}

/** Has `ME` keep a room, and the deletion wait for their word. */
export async function begun(): Promise<void> {
  renew(ME);
  await keeping.see([room(1)]);
  beginErase();
}

boot();
