import {
<<<<<<< HEAD
  type Identity,
  identitySchema,
  type Opener,
  openerSchema,
} from './identity';
=======
  IDENTITY,
  type Identity,
  OPENER,
  type Opener,
} from '@/cube/entities/player';
>>>>>>> origin/main

const IDENTITY_KEY = 'cube.player';

/** Where this browser, and nothing else, keeps what opens the player's Drive anew. */
const REFRESH_KEY = 'cube.refresh';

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

/** Where a browser kept each account's own wallet, whose cubles nobody counts. */
const WALLET_KEYS = 'cube.wallet.';

/** Clears `store` of the wallets kept in browsers before the world held any. */
export function dropWallets(store: Storage): void {
  for (const key of Object.keys(store)) {
    if (key.startsWith(WALLET_KEYS)) store.removeItem(key);
  }
}

/**
 * Who this browser remembers as signed in, if anyone. An identity it kept with
 * no session proves nothing, so whoever it was signs in again.
 */
export function rememberedIdentity(store: Storage): Identity | null {
  const text = store.getItem(IDENTITY_KEY);
  return text === null
    ? null
    : (identitySchema.safeParse(JSON.parse(text)).data ?? null);
}

/** Remembers `identity` on this browser, or forgets it given null. */
export function remember(store: Storage, identity: Identity | null): void {
  if (identity === null) store.removeItem(IDENTITY_KEY);
  else store.setItem(IDENTITY_KEY, JSON.stringify(identity));
}

/**
 * What opens the Drive of whoever is signed in, if this browser keeps it. A
 * token kept with no mark could be any key's, so it opens nothing.
 */
export function rememberedOpener(store: Storage): Opener | null {
  const text = store.getItem(REFRESH_KEY);
  return text?.startsWith('{') === true
    ? openerSchema.parse(JSON.parse(text))
    : null;
}

/** Keeps `opener` on this browser, or drops the one it kept given null. */
export function rememberOpener(store: Storage, opener: Opener | null): void {
  if (opener === null) store.removeItem(REFRESH_KEY);
  else store.setItem(REFRESH_KEY, JSON.stringify(opener));
}
