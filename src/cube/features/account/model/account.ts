import { pick } from '@/kernel/shared/lib/collections';

import type { Refusal } from '@/cube/shared/backend-protocol';
import { keeping } from '@/cube/shared/keeping';

import { forgotten, opened } from './backend';
import { freshKey, keepKey, keptKey } from './cube-key';
import { emptyFolder } from './drive';
import { driveCopy, type DriveState } from './drive-copy';
import { askGoogle } from './google';
import { type Grant, grantFor, revoke } from './grant';
import type { Identity } from './identity';
import {
  dropWallets,
  remember,
  rememberedIdentity,
  rememberedRefresh,
  rememberRefresh,
  storage,
} from './stored';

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
  /** `erasing` is a deletion failed halfway, which can be tried again whole. */
  | { at: 'failed'; message: string; erasing: boolean };

/**
 * Who is playing on this page, and whether this browser keeps anything: where
 * it does, it remembers whoever is signed in until they sign out.
 */
export type Held = {
  identity: Identity | null;
  /** Whether this browser keeps anything; false, nothing outlives the page. */
  storable: boolean;
  /** How the signed-in player's Drive stands beside what this browser keeps. */
  drive: DriveState;
  step: SignInStep;
};

const IDLE: SignInStep = { at: 'idle' };

/** Nobody, as the static HTML renders the page and hydration starts it. */
export const NOBODY: Held = {
  identity: null,
  storable: false,
  drive: 'shut',
  step: IDLE,
};

/**
 * The page's one account. Memory is its truth and storage only its copy, so
 * a browser refusing storage still plays, its account lasting the visit.
 */
let held = NOBODY;
/**
 * What Google answered a step with, held in memory only while the step needs
 * it: the cube's folder opens with it, and the Worker learns the account by it.
 */
let grant: Grant | null = null;
/** Stops waiting for Google's window, while a step does. */
let abandon: (() => void) | null = null;
/**
 * Whose data is being deleted, until all of it is: the Worker signs the page
 * out halfway, and a second try still needs to know who it was.
 */
let doomed: Identity | null = null;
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

/** The player's things in their Drive, beside this browser's. */
const copy = driveCopy(keeping, (drive) => {
  if (drive === 'shut' && store !== null) rememberRefresh(store, null);
  hold({ ...held, drive });
});

const enter = (identity: Identity): void => {
  hold({ ...held, identity, step: IDLE });
};

/** Makes what this page keeps `owner`'s, or nobody's; the page goes on where the browser fails it. */
const keepFor = async (owner: string | null): Promise<void> =>
  keeping.belongTo(owner).catch(reportError);

/** Opens the signed-in player's Drive by `refresh`, once their things are in place on this browser. */
function openDrive(id: string, refresh: string, pass?: Grant['pass']): void {
  hold({ ...held, drive: 'kept' });
  copy.open(id, refresh, pass);
}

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
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) copy.hurry();
  });
  const kept = store === null ? null : rememberedIdentity(store);
  keepFor(kept?.id ?? null).catch(reportError);
  if (kept === null) {
    hold(held);
    return;
  }
  enter(kept);
  const refresh = store === null ? null : rememberedRefresh(store);
  if (refresh !== null) openDrive(kept.id, refresh);
}

/**
 * Signs out, and this browser forgets who was signed in and what opens their
 * Drive. What it keeps of theirs stays filed under them, shown to nobody else.
 */
function leave(step: SignInStep): void {
  grant = null;
  if (store !== null) {
    remember(store, null);
    rememberRefresh(store, null);
  }
  copy.shut().catch(reportError);
  hold({ ...NOBODY, ...pick(held, 'storable'), step });
  keepFor(null).catch(reportError);
}

/**
 * Signs the player out for good: their things go to their Drive once more, and
 * then from this browser, where they stay if Drive did not take them. Nothing
 * the page does afterwards is kept, so load it anew once this settles.
 */
export async function logOut(): Promise<void> {
  stepTo({ at: 'busy' });
  await copy.leave().catch(reportError);
  keeping.finish();
  leave(IDLE);
}

/**
 * Drops whatever step is under way, and what Google proved for it; a window
 * of Google's still open answers no one.
 */
export const cancel = (): void => {
  abandon?.();
  abandon = null;
  grant = null;
  doomed = null;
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
      erasing: doomed !== null,
    });
  });
}

/** What Google granted a step, which only a step it answered leaves in memory. */
function granted(): Grant {
  if (grant === null) throw new Error('Google has not answered yet');
  return grant;
}

/**
 * Signs in with `key`, or stops at the Worker's refusal of it. The player's
 * Drive merges in behind it, what was walked signed out being theirs by then.
 */
async function admit({ pass, refresh }: Grant, key: string): Promise<void> {
  const { bearer: token } = pass;
  const answer = await opened({ token, key });
  if (typeof answer === 'string') {
    stepTo({ at: 'refused', reason: answer });
    return;
  }
  grant = null;
  const id = answer.publicId;
  await keepFor(id);
  enter({ id, ...pick(answer, 'session') });
  if (store !== null) rememberRefresh(store, refresh);
  if (refresh !== null) {
    openDrive(id, refresh, pass);
    return;
  }
  hold({ ...held, drive: 'shut' });
  await copy.shut();
}

/** Ends a deletion, nothing being left of it to do. */
function erased(): void {
  doomed = null;
  stepTo({ at: 'erased' });
}

/**
 * Retires the player's key at the Worker, so the public ID links to no one,
 * and deletes all they keep, from their Drive and from this browser. Every
 * part of it can be done again, so a failure halfway is tried again whole.
 */
async function erase({ pass: { bearer: token } }: Grant): Promise<void> {
  const id = doomed?.id;
  await forgotten(token);
  await copy.shut();
  await emptyFolder(token);
  await revoke(token);
  // Nothing more is filed under the player once the page is nobody's.
  leave({ at: 'busy' });
  const kept = id === undefined ? null : await keeping.all(id);
  if (id !== undefined && kept !== null) await keeping.drop(id, kept);
  erased();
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
    const proof = await asking.answered;
    abandon = null;
    stepTo({ at: 'busy' });
    grant = await grantFor(proof);
    const { bearer: token } = grant.pass;
    await (intent === 'erase'
      ? erase(grant)
      : admit(grant, (await keptKey(token)) ?? (await newKey(token))));
  });
}

export const signIn = (): void => {
  viaGoogle('enter');
};

/** Deletes the player's data, once Google proves the account again. */
export const confirmErase = (): void => {
  doomed = held.identity ?? doomed;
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
    const again = granted();
    const { bearer: token } = again.pass;
    stepTo({ at: 'busy' });
    await forgotten(token);
    await admit(again, await newKey(token));
  });
}

/** Keeps `identity`, whose session is a fresh one, if that player is signed in. */
export function renew(identity: Identity): void {
  if (held.identity?.id === identity.id) hold({ ...held, identity });
}

/** Signs out whoever is signed in by `session`, which the Worker turned away. */
export function expire(session: string): void {
  if (held.identity?.session === session)
    leave(doomed === null ? IDLE : held.step);
}
