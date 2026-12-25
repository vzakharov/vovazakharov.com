import { pick } from '@/kernel/shared/lib/collections';

import type { Refusal } from '@/cube/shared/backend-protocol';
import type { Identity } from '@/cube/entities/player';

import { forgotten, opened } from './backend';
import { dropKey, freshKey, keepKey, keptKey } from './drive';
import { askGoogle } from './google';
import { dropWallets, remember, rememberedIdentity, storage } from './stored';

/** What Google's answer is for: signing in, or deleting the player's data. */
type Intent = 'enter' | 'erase';

/**
 * Where signing in, or deleting, stands. `erasing` waits for the player to
 * confirm, `google` for Google's window to answer.
 */
export type SignInStep =
  | { at: 'idle' }
  | { at: 'erasing' }
  | { at: 'google' }
  | { at: 'busy' }
  | { at: 'refused'; reason: Refusal }
  | { at: 'erased' }
  | { at: 'failed'; message: string };

/**
 * Who is playing on this page, and whether this browser keeps anything: where
 * it does, it remembers whoever is signed in until they sign out.
 */
export type Held = {
  identity: Identity | null;
  /** Whether this browser keeps anything; false, nothing outlives the page. */
  storable: boolean;
  step: SignInStep;
};

const IDLE: SignInStep = { at: 'idle' };

/** Nobody, as the static HTML renders the page and hydration starts it. */
export const NOBODY: Held = {
  identity: null,
  storable: false,
  step: IDLE,
};

/**
 * The Drive token Google answered with, held in memory only while a step
 * needs it: the cube's folder opens with it, and the Worker learns the
 * account by it.
 */
type Pass = string;

/**
 * The page's one account. Memory is its truth and storage only its copy, so
 * a browser refusing storage still plays, its account lasting the visit.
 */
let held = NOBODY;
let pass: Pass | null = null;
/** Stops waiting for Google's window, while a step does. */
let abandon: (() => void) | null = null;
let store: Storage | null = null;
let booted = false;
const listeners = new Set<() => void>();

export const heldNow = (): Held => held;

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Makes `next` what is held, keeps it where this browser keeps anything. */
function hold(next: Held): void {
  held = next;
  if (store !== null && next.identity !== null) remember(store, next.identity);
  for (const listener of listeners) listener();
}

const stepTo = (step: SignInStep): void => {
  hold({ ...held, step });
};

const enter = (identity: Identity): void => {
  hold({ ...held, identity, step: IDLE });
};

/**
 * Starts the account, once the page runs, as whoever this browser remembers.
 * Runs once a page however many parts call it, so the start menu and the
 * cube may each boot it.
 */
export function boot(): void {
  if (booted) return;
  booted = true;
  store = storage();
  held = { ...held, storable: store !== null };
  if (store !== null) dropWallets(store);
  const kept = store === null ? null : rememberedIdentity(store);
  if (kept === null) hold(held);
  else enter(kept);
}

/** Signs out, and this browser forgets who was signed in. */
function leave(step: SignInStep): void {
  pass = null;
  if (store !== null) remember(store, null);
  hold({ ...NOBODY, ...pick(held, 'storable'), step });
}

export const logOut = (): void => {
  leave(IDLE);
};

/**
 * Drops whatever step is under way, and what Google proved for it; a window
 * of Google's still open answers no one.
 */
export const cancel = (): void => {
  abandon?.();
  abandon = null;
  pass = null;
  stepTo(IDLE);
};

/** Asks the player to confirm, and Google again, before deleting their data. */
export const beginErase = (): void => {
  stepTo({ at: 'erasing' });
};

/**
 * Starts `work` at once, within the click that asked for it, and shows its
 * failure as the step's, so the click has nothing left to handle.
 */
function shown(work: () => Promise<void>): void {
  work().catch((error: unknown) => {
    stepTo({
      at: 'failed',
      message: error instanceof Error ? error.message : String(error),
    });
  });
}

/** The pass a step needs, which only a step Google answered leaves in memory. */
function passed(): Pass {
  if (pass === null) throw new Error('Google has not answered yet');
  return pass;
}

/** Signs in with `key`, or stops at the Worker's refusal of it. */
async function admit(token: string, key: string): Promise<void> {
  const answer = await opened({ token, key });
  if (typeof answer === 'string') {
    stepTo({ at: 'refused', reason: answer });
    return;
  }
  pass = null;
  enter({ id: answer.publicId, ...pick(answer, 'session') });
}

/**
 * Deletes the key from Drive and retires it at the Worker, so the public ID
 * links to no one, and forgets the player on this browser.
 */
async function erase(token: string): Promise<void> {
  await dropKey(token);
  await forgotten(token);
  leave({ at: 'erased' });
}

/**
 * Opens Google's window and does what its answer is for. Call it from the
 * click that asks: the window needs one.
 */
function viaGoogle(intent: Intent): void {
  shown(async () => {
    const asking = askGoogle();
    abandon = asking.abandon;
    stepTo({ at: 'google' });
    const token = await asking.answered;
    abandon = null;
    pass = token;
    stepTo({ at: 'busy' });
    await (intent === 'erase'
      ? erase(token)
      : admit(token, (await keptKey(token)) ?? (await newKey(token))));
  });
}

export const signIn = (): void => {
  viaGoogle('enter');
};

/** Deletes the player's data, once Google proves the account again. */
export const confirmErase = (): void => {
  viaGoogle('erase');
};

/** A fresh cube key, kept in the player's Drive. */
async function newKey(drive: string): Promise<string> {
  const key = freshKey();
  await keepKey(drive, key);
  return key;
}

/**
 * Starts the Google account over with a new key, its old one retired: what
 * the old public ID owns stays under it, which nobody can link to the player.
 */
export function startOver(): void {
  shown(async () => {
    const token = passed();
    stepTo({ at: 'busy' });
    await forgotten(token);
    await admit(token, await newKey(token));
  });
}

/** Keeps `identity`, whose session is a fresh one, if that player is signed in. */
export function renew(identity: Identity): void {
  if (held.identity?.id === identity.id) hold({ ...held, identity });
}

/** Signs out whoever is signed in by `session`, which the Worker turned away. */
export function expire(session: string): void {
  if (held.identity?.session === session) leave(IDLE);
}
