import { IDENTITY, type Identity } from './identity';
import { parsed, serialized, type Wallet } from './wallet';

/** Holds a public ID: a Google ID kept by an earlier build sits apart, unread. */
const IDENTITY_KEY = 'cube.player';
const walletKey = (id: string): string => `cube.wallet.${id}`;

/**
 * This browser's storage, or null where it refuses it (a private window,
 * blocked site data) — which the account dialog tells the player, since
 * nothing then outlives the page.
 */
export function storage(): Storage | null {
  try {
    const probe = 'cube.probe';
    localStorage.setItem(probe, probe);
    localStorage.removeItem(probe);
    return localStorage;
  } catch {
    return null;
  }
}

/** Who this browser remembers as signed in, if anyone. */
export function rememberedIdentity(store: Storage): Identity | null {
  const text = store.getItem(IDENTITY_KEY);
  return text === null ? null : IDENTITY.parse(JSON.parse(text));
}

/** Remembers `identity` on this browser, or forgets it given null. */
export function remember(store: Storage, identity: Identity | null): void {
  if (identity === null) store.removeItem(IDENTITY_KEY);
  else store.setItem(IDENTITY_KEY, JSON.stringify(identity));
}

/** `id`'s wallet as this browser keeps it, or null where it keeps none. */
export function storedWallet(store: Storage, id: string): Wallet | null {
  const text = store.getItem(walletKey(id));
  return text === null ? null : parsed(text);
}

/** Forgets `id`'s wallet on this browser. */
export function forgetWallet(store: Storage, id: string): void {
  store.removeItem(walletKey(id));
}

/** Keeps `wallet` as `id`'s on this browser. */
export function storeWallet(store: Storage, id: string, wallet: Wallet): void {
  store.setItem(walletKey(id), serialized(wallet));
}
