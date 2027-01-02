import { pick } from '@/kernel/shared/lib/collections';

import {
  type Erasure,
  random32,
  type Refusal,
} from '@/cube/shared/backend-protocol';
import { keeping } from '@/cube/shared/keeping';
import type { Identity, Opener } from '@/cube/entities/player';

import { forgotten, opened } from './backend';
import { keepKey, keptKey, markOf } from './cube-key';
import { folder } from './drive';
import { driveCopy, type DriveState } from './drive-copy';
import { dropKept } from './drive-union';
import { askGoogle } from './google';
import { type Grant, grantFor } from './grant';
import {
  dropWallets,
  remember,
  rememberedIdentity,
  rememberedOpener,
  rememberOpener,
  storage,
} from './stored';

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
  /**
   * `player` is the public ID of whoever is deleted, which `onErased` tells of;
   * `isBegunAnew`, where their Google account has another player by now, whom
   * none of it touched.
   */
  | ({ at: 'erased'; player: string | null } & Erasure)
  | { at: 'failed'; message: string; intent: Intent };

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
 * While the player's data is being deleted, whether the Worker has turned their
 * session away meanwhile. It does so once it has forgotten them, and signing
 * out at that would leave nothing to try the rest again with. Null otherwise.
 */
let turnedAway: boolean | null = null;
let store: Storage | null = null;
let booted = false;
const listeners = new Set<() => void>();
/** What is done before a player who signs out is gone. */
const partings = new Set<() => Promise<void>>();

export const heldNow = (): Held => held;

/** The public ID of whoever is signed in; null for nobody. */
export const playerNow = (): string | null => held.identity?.id ?? null;

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Tells `hear` the public ID of a player whose data is deleted on this page, for what else is kept under it to go too; it may do so more than once. */
export function onErased(hear: (player: string) => void): void {
  subscribe(() => {
    const { step } = held;
    if (step.at === 'erased' && step.player !== null) hear(step.player);
  });
}

/** Has `part` done as a player signs out, while the page is still theirs to the world; they are signed out whether or not it fails. */
export const onLeaving = (part: () => Promise<void>): void => {
  partings.add(part);
};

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
  if (drive === 'shut' && store !== null) rememberOpener(store, null);
  hold({ ...held, drive });
});

const enter = (identity: Identity): void => {
  hold({ ...held, identity, step: IDLE });
};

/** Makes what this page keeps `owner`'s, or nobody's; the page goes on where the browser fails it. */
const keepFor = async (owner: string | null): Promise<void> =>
  keeping.belongTo(owner).catch(reportError);

/** Opens the Drive of player `id` by `opener`; `keepFor` has by then made the page theirs. */
function openDrive(id: string, opener: Opener, pass?: Grant['pass']): void {
  hold({ ...held, drive: 'kept' });
  copy.open(id, opener, pass);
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
  const opener = store === null ? null : rememberedOpener(store);
  if (opener !== null) openDrive(kept.id, opener);
}

/**
 * Signs out, and this browser forgets who was signed in and what opens their
 * Drive. What it keeps of theirs stays filed under them, shown to nobody else.
 */
function leave(step: SignInStep): void {
  grant = null;
  turnedAway = null;
  if (store !== null) {
    remember(store, null);
    rememberOpener(store, null);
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
  await Promise.all(
    [...partings].map(async (part) => part().catch(reportError)),
  );
  await copy.leave().catch(reportError);
  keeping.finish();
  leave(IDLE);
}

/**
 * Drops whatever step is under way, and what Google proved for it, closing
 * Google's window where the browser lets the page.
 */
export const cancel = (): void => {
  abandon?.();
  abandon = null;
  if (turnedAway === true) {
    leave(IDLE);
    return;
  }
  turnedAway = null;
  grant = null;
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

/** What Google granted a step, which only a step it answered leaves in memory. */
function granted(): Grant {
  if (grant === null) throw new Error('Google has not answered yet');
  return grant;
}

/**
 * Signs in with `key`, or answers why the Worker refused it. The player's
 * Drive merges in behind it, what was walked signed out being theirs by then.
 */
async function entered(
  { pass, refresh }: Grant,
  key: string,
): Promise<Refusal | null> {
  const { bearer: token } = pass;
  const answer = await opened({ token, key });
  if (typeof answer === 'string') return answer;
  grant = null;
  const id = answer.publicId;
  await keepFor(id);
  enter({ id, ...pick(answer, 'session') });
  const opener = refresh === null ? null : { refresh, mark: await markOf(key) };
  if (store !== null) rememberOpener(store, opener);
  if (opener !== null) {
    openDrive(id, opener, pass);
    return null;
  }
  hold({ ...held, drive: 'shut' });
  await copy.shut();
  return null;
}

/** Signs in with `key`, or stops at the Worker's refusal of it. */
async function admit(by: Grant, key: string): Promise<void> {
  const reason = await entered(by, key);
  if (reason !== null) stepTo({ at: 'refused', reason });
}

/**
 * Has the Worker forget `player`, then deletes all they keep, from their Drive
 * and from this browser, and signs them out. In that order, a failure at any
 * of it can be tried again whole. An account begun anew keeps its Drive folder,
 * the new player's key being in it.
 */
async function erase(
  { pass: { bearer: token } }: Grant,
  player: Identity | null,
): Promise<void> {
  const erasure = await forgotten({ token, session: player?.session });
  if (erasure === null) {
    stepTo({ at: 'mismatched' });
    return;
  }
  await copy.shut();
  if (!erasure.isBegunAnew) await folder.erase(token);
  // Made nobody's first, so that the page files nothing more under the player.
  await keeping.belongTo(null);
  const kept = player === null ? null : await keeping.all(player.id);
  if (player !== null && kept !== null) await keeping.drop(player.id, kept);
  leave({ at: 'erased', player: player?.id ?? null, ...erasure });
}

/**
 * Opens Google's window and does what its answer is for. Call it from the
 * click that asks: the window needs one.
 */
function viaGoogle(intent: Intent): void {
  const player = held.identity;
  shown(intent, async () => {
    const asking = askGoogle(store);
    abandon = asking.abandon;
    stepTo({ at: 'google' });
    const proof = await asking.answered;
    abandon = null;
    stepTo({ at: 'busy' });
    grant = await grantFor(proof);
    const { bearer: token } = grant.pass;
    await (intent === 'erase'
      ? erase(grant, player)
      : admit(grant, (await keptKey(token)) ?? (await newKey(token))));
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
  const key = random32();
  await keepKey(drive, key);
  return key;
}

/**
 * Starts the Google account over with a new key, its old one retired. What the
 * old public ID owns stays in the world: without its key, the server can't tell
 * which ID that was. A deleted player's map and settings go from Drive; a player
 * who only lost their key keeps them. Where another browser has started the
 * account over since, signs in as the player begun there.
 */
export function startOver(): void {
  shown('enter', async () => {
    const again = granted();
    const { bearer: token } = again.pass;
    stepTo({ at: 'busy' });
    const kept = await keptKey(token);
    const reason = kept === null ? null : await entered(again, kept);
    if (kept !== null && reason === null) return;
    await forgotten({ token });
    // Before the new key is written: if this fails, the old one is still there
    // to be refused, and the next try clears them.
    if (reason === 'retired') await dropKept(token);
    await admit(again, await newKey(token));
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
