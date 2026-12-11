import { pick } from '@/kernel/shared/lib/collections';

import type { Refusal } from '@/cube/shared/backend-protocol';
import type { SignMount } from '@/cube/entities/world';

import { forgotten, opened } from './backend';
import { driveToken, dropKey, freshKey, keepKey, keptKey } from './drive';
import { type Identity, subOfCredential } from './identity';
import {
  forgetWallet,
  remember,
  rememberedIdentity,
  storage,
  storedWallet,
  storeWallet,
} from './stored';
import {
  credited,
  EMPTY_WALLET,
  giftOf,
  type Wallet,
  withRoom,
} from './wallet';

/** What Google's answer is for: signing in, or deleting the player's data. */
type Intent = 'enter' | 'erase';

/**
 * Where signing in, or deleting, stands. Google's button answers first; the
 * Drive popup then needs a click of its own, which `drive` waits for.
 */
export type SignInStep =
  | { at: 'idle' }
  | { at: 'erasing' }
  | { at: 'drive'; intent: Intent }
  | { at: 'busy' }
  | { at: 'refused'; reason: Refusal }
  | { at: 'erased' }
  | { at: 'failed'; message: string };

/**
 * Who is playing on this page, what they hold, and what this browser keeps:
 * where it keeps anything, it remembers whoever is signed in until they sign
 * out. Until the Worker keeps wallets, a wallet lives in one browser only.
 */
export type Held = {
  identity: Identity | null;
  wallet: Wallet;
  /** Whether this browser keeps anything; false, nothing outlives the page. */
  storable: boolean;
  /** Cubles given before anyone signed in, credited on sign-in. */
  pending: number;
  step: SignInStep;
};

const IDLE: SignInStep = { at: 'idle' };

/** Nobody, as the static HTML renders the page and hydration starts it. */
export const NOBODY: Held = {
  identity: null,
  wallet: EMPTY_WALLET,
  storable: false,
  pending: 0,
  step: IDLE,
};

/** What Google proved, held in memory only while a step needs it. */
type Pass = { idToken: string; sub: string; drive: string | null };

/**
 * The page's one account. Memory is its truth and storage only its copy, so
 * a browser refusing storage still plays, its account lasting the visit.
 */
let held = NOBODY;
let pass: Pass | null = null;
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
  if (store !== null && next.identity !== null) {
    storeWallet(store, next.identity.id, next.wallet);
    remember(store, next.identity);
  }
  for (const listener of listeners) listener();
}

const stepTo = (step: SignInStep): void => {
  hold({ ...held, step });
};

/** `identity` held with the wallet this browser keeps for it, and `pending` credited. */
function enter(identity: Identity): void {
  const kept = (store && storedWallet(store, identity.id)) ?? EMPTY_WALLET;
  hold({
    ...held,
    identity,
    wallet: held.pending > 0 ? credited(kept, held.pending) : kept,
    pending: 0,
    step: IDLE,
  });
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

/** Drops whatever step is under way, and what Google proved for it. */
export const cancel = (): void => {
  pass = null;
  stepTo(IDLE);
};

/** Asks Google again before deleting the signed-in player's data. */
export const beginErase = (): void => {
  stepTo({ at: 'erasing' });
};

/**
 * Takes the ID token Google's button hands back, for whatever the step asks
 * it for; throws on a token that is not one for the cube.
 */
export function takeCredential(credential: string): void {
  const sub = subOfCredential(credential, Date.now());
  pass = { idToken: credential, sub, drive: null };
  stepTo({
    at: 'drive',
    intent: held.step.at === 'erasing' ? 'erase' : 'enter',
  });
}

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
async function admit(idToken: string, key: string): Promise<void> {
  const answer = await opened({ idToken, key });
  if (typeof answer === 'string') {
    stepTo({ at: 'refused', reason: answer });
    return;
  }
  pass = null;
  enter({ id: answer.publicId });
}

/**
 * Deletes the key from Drive and retires it at the Worker, so the public ID
 * links to no one, and forgets the player on this browser.
 */
async function erase(idToken: string, drive: string): Promise<void> {
  const { identity } = held;
  await dropKey(drive);
  await forgotten(idToken);
  if (store !== null && identity !== null) forgetWallet(store, identity.id);
  leave({ at: 'erased' });
}

/**
 * Reaches the player's Drive and does what Google's answer was for. Call it
 * from the click that asks for it: Drive's popup needs one.
 */
export function connectDrive(): void {
  const { step } = held;
  shown(async () => {
    const { idToken, sub } = passed();
    if (step.at !== 'drive') throw new Error('Nothing waits on Google Drive');
    const token = driveToken(sub);
    stepTo({ at: 'busy' });
    const drive = await token;
    pass = { idToken, sub, drive };
    await (step.intent === 'erase'
      ? erase(idToken, drive)
      : admit(idToken, (await keptKey(drive)) ?? (await newKey(drive))));
  });
}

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
    const { idToken, drive } = passed();
    if (drive === null) throw new Error('Google Drive has not answered yet');
    stepTo({ at: 'busy' });
    await forgotten(idToken);
    await admit(idToken, await newKey(drive));
  });
}

/**
 * Gives `value` cubles, whole and above zero: to the account logged in, or,
 * with nobody logged in, to whoever logs in next. Returns the balance, or
 * null while they wait.
 */
export function give(value: unknown): number | null {
  const gift = giftOf(value);
  if (held.identity === null) {
    hold({ ...held, pending: held.pending + gift });
    return null;
  }
  hold({ ...held, wallet: credited(held.wallet, gift) });
  return held.wallet.balance;
}

/** Buys the room `key`, its sign at `mount`, for `price`; throws if short. */
export const buy = (key: string, mount: SignMount, price: number): void => {
  hold({ ...held, wallet: withRoom(held.wallet, key, mount, price) });
};
