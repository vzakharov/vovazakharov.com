import { pick } from '@/kernel/shared/lib/collections';

import type { Refusal } from '@/cube/shared/backend-protocol';

import { forgotten, opened } from './backend';
import { dropKey, freshKey, keepKey, keptKey } from './drive';
import { askGoogle } from './google';
import type { Identity } from './identity';
import { dropWallets, remember, rememberedIdentity, storage } from './stored';

/** What Google's answer is for: signing in, or deleting the player's data. */
type Intent = 'enter' | 'erase';

/**
 * Where signing in, or deleting, stands. `erasing` waits for the player to
 * confirm, `google` for Google's window to answer; `mismatched` has the player
 * confirm again, having picked a Google account that is not the player's.
 */
export type SignInStep =
  | { at: 'idle' }
  | { at: 'erasing' }
  | { at: 'google' }
  | { at: 'busy' }
  | { at: 'refused'; reason: Refusal }
  | { at: 'mismatched' }
  | { at: 'erased' }
  | { at: 'failed'; message: string; intent: Intent };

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
/**
 * While the player's data is being deleted, whether the Worker has turned their
 * session away meanwhile. It does so once it has forgotten them, and signing
 * out at that would leave nothing to try the rest again with. Null otherwise.
 */
let turnedAway: boolean | null = null;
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
  turnedAway = null;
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
  if (turnedAway === true) {
    leave(IDLE);
    return;
  }
  turnedAway = null;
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
function shown(intent: Intent, work: () => Promise<void>): void {
  work().catch((error: unknown) => {
    stepTo({
      at: 'failed',
      message: error instanceof Error ? error.message : String(error),
      intent,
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
 * Has the Worker forget the player of `session`, then deletes the key from
 * Drive and forgets them on this browser. In that order, a failure at either
 * can be tried again.
 */
async function erase(
  token: string,
  session: string | undefined,
): Promise<void> {
  if (!(await forgotten({ token, session }))) {
    stepTo({ at: 'mismatched' });
    return;
  }
  await dropKey(token);
  leave({ at: 'erased' });
}

/**
 * Opens Google's window and does what its answer is for. Call it from the
 * click that asks: the window needs one.
 */
function viaGoogle(intent: Intent): void {
  const session = held.identity?.session;
  shown(intent, async () => {
    const asking = askGoogle();
    abandon = asking.abandon;
    stepTo({ at: 'google' });
    const token = await asking.answered;
    abandon = null;
    pass = token;
    stepTo({ at: 'busy' });
    await (intent === 'erase'
      ? erase(token, session)
      : admit(token, (await keptKey(token)) ?? (await newKey(token))));
  });
}

export const signIn = (): void => {
  viaGoogle('enter');
};

/** Deletes the player's data, once Google proves the account again. */
export const confirmErase = (): void => {
  turnedAway ??= false;
  viaGoogle('erase');
};

/** A fresh cube key, kept in the player's Drive. */
async function newKey(drive: string): Promise<string> {
  const key = freshKey();
  await keepKey(drive, key);
  return key;
}

/**
 * Starts the Google account over with a new key, its old one retired. What the
 * old public ID owns stays in the world: with no session of its own, nobody can
 * tell which ID that was.
 */
export function startOver(): void {
  shown('enter', async () => {
    const token = passed();
    stepTo({ at: 'busy' });
    await forgotten({ token });
    await admit(token, await newKey(token));
  });
}

/** Keeps `identity`, whose session is a fresh one, if that player is signed in. */
export function renew(identity: Identity): void {
  if (held.identity?.id === identity.id) hold({ ...held, identity });
}

/** Signs out whoever is signed in by `session`, which the Worker turned away. */
export function expire(session: string): void {
  if (held.identity?.session !== session) return;
  if (turnedAway === null) leave(IDLE);
  else turnedAway = true;
}
