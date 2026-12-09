import { pick } from '@/kernel/shared/lib/collections';

import type { SignMount } from '@/cube/entities/world';

import { type Identity, identityOfCredential } from './identity';
import {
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
  /** Кубики given before anyone signed in, credited on sign-in. */
  pending: number;
};

/** Nobody, as the static HTML renders the page and hydration starts it. */
export const NOBODY: Held = {
  identity: null,
  wallet: EMPTY_WALLET,
  storable: false,
  pending: 0,
};

/**
 * The page's one account. Memory is its truth and storage only its copy, so
 * a browser refusing storage still plays, its account lasting the visit.
 */
let held = NOBODY;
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

/** `identity` held with the wallet this browser keeps for it, and `pending` credited. */
function enter(identity: Identity): Identity {
  const kept = (store && storedWallet(store, identity.id)) ?? EMPTY_WALLET;
  hold({
    ...held,
    identity,
    wallet: held.pending > 0 ? credited(kept, held.pending) : kept,
    pending: 0,
  });
  return identity;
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

/**
 * Signs in as the Google account `credential` names, the ID token Google's
 * button hands back; throws on a token that is not one for the cube.
 */
export const signIn = (credential: string): void => {
  enter(identityOfCredential(credential, Date.now()));
};

/** Signs out, and this browser forgets who was signed in. */
export function logOut(): void {
  if (store !== null) remember(store, null);
  hold({ ...NOBODY, ...pick(held, 'storable') });
}

/**
 * Gives `value` кубики, whole and above zero: to the account logged in, or,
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
