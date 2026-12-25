import { z } from 'zod';

import { asError } from '@/kernel/shared/lib/error-class';

import {
  digest,
  GOOGLE_CLIENT_ID,
  type googleRequestSchema,
  random32,
  SIGNED_IN_PATH,
} from '@/cube/shared/backend-protocol';

const AUTH = 'https://accounts.google.com/o/oauth2/v2/auth';

/**
 * The one permission the cube asks: its own hidden folder in the player's
 * Drive. Asked alone, it takes one Allow, where asked beside sign-in Google
 * shows it as a box the player may leave unticked; the Worker learns whose
 * account it is from Google, by its token.
 */
export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';

/** The channel the window that came back hands Google's answer over on. */
const CHANNEL = 'cube-google';

/** Where a page waiting for Google's window says so, a key for each `state` it waits for. */
const WAITING_KEYS = 'cube.waiting.';

const allowedSchema = z.object({ state: z.string(), code: z.string().min(1) });

const deniedSchema = z.object({ state: z.string(), error: z.string() });

/**
 * The code Google's answer carries, read off the query of the address the
 * window came back with: null when it answers another sign-in than `state`,
 * as one in another tab does. Throws on a refusal.
 */
export function codeOf(answer: string, state: string): string | null {
  const fields = Object.fromEntries(new URLSearchParams(answer));
  if (fields['state'] !== state) return null;
  const denied = deniedSchema.safeParse(fields);
  if (denied.success)
    throw new Error(
      denied.data.error === 'access_denied'
        ? 'Google sign-in was cancelled'
        : `Google answered ${denied.data.error}`,
    );
  return allowedSchema.parse(fields).code;
}

/**
 * Google's address for one sign-in, `state` naming it and `verifier` making
 * the code it ends in of use to this page alone. The consent it asks every
 * time is what makes Google give a refresh token every time.
 */
export async function googleUrl(
  state: string,
  verifier: string,
  origin: string,
): Promise<string> {
  const challenge = await digest(new TextEncoder().encode(verifier));
  return `${AUTH}?${new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID,
    redirect_uri: `${origin}${SIGNED_IN_PATH}`,
    response_type: 'code',
    access_type: 'offline',
    prompt: 'consent',
    code_challenge: challenge,
    code_challenge_method: 'S256',
    scope: DRIVE_SCOPE,
    state,
  })}`;
}

/** What a sign-in brings back: Google's code, and what proves it was asked for here. */
type Proof = Extract<z.infer<typeof googleRequestSchema>, { code: string }>;

/** A sign-in under way: Google's answer, and the way to stop waiting for it, its window closed. */
export type Asking = { answered: Promise<Proof>; abandon: () => void };

/**
 * Opens Google's window, so call it within the click that asks: browsers
 * block a window opened later, which is why it opens empty, its address
 * taking a moment to make. Its answer comes back over a channel rather
 * than through `window.opener`, which an opener policy on Google's pages may
 * cut. Throws when the browser blocks the window all the same. While it waits
 * it says so in `store`, for the window to read.
 */
export function askGoogle(store: Storage | null): Asking {
  const state = random32();
  const verifier = random32();
  const channel = new BroadcastChannel(CHANNEL);
  const opened = window.open('', 'cube-google', 'popup,width=500,height=640');
  if (opened === null) {
    channel.close();
    throw new Error('The browser blocked Google’s window');
  }
  const waiting = `${WAITING_KEYS}${state}`;
  store?.setItem(waiting, '');
  const stop = (): void => {
    channel.close();
    store?.removeItem(waiting);
    globalThis.removeEventListener('pagehide', stop);
  };
  // A page that goes waits no longer, and a window it left open must know.
  globalThis.addEventListener('pagehide', stop);
  const answered = new Promise<Proof>((resolve, reject) => {
    googleUrl(state, verifier, location.origin)
      .then((url) => {
        opened.location.href = url;
      })
      .catch(reject);
    channel.addEventListener('message', ({ data }: MessageEvent<unknown>) => {
      try {
        const code = codeOf(z.string().parse(data), state);
        if (code === null) return;
        resolve({ code, verifier });
      } catch (error) {
        reject(asError(error));
      }
      stop();
    });
  });
  return {
    answered,
    abandon: () => {
      stop();
      opened.close();
    },
  };
}

/**
 * Hands Google's answer from the window it came back to over to the page that
 * asked, wipes it from the address and closes the window. Where `store` says
 * that page waits no more, it calls `unheard` instead, to tell the player that
 * what they finished at Google had no effect.
 */
export function relayGoogle(store: Storage | null, unheard: () => void): void {
  const { hash, pathname, search } = location;
  // Told already, or opened by hand: there is no answer to hand over.
  if (search === '' && hash === '') return;
  history.replaceState(null, '', pathname);
  const state = new URLSearchParams(search).get('state');
  if (state !== null && store?.getItem(`${WAITING_KEYS}${state}`) === null) {
    unheard();
    return;
  }
  const channel = new BroadcastChannel(CHANNEL);
  // A page of an older build still open asked for a token, which comes after the `#`.
  // eslint-disable-next-line unicorn/require-post-message-target-origin -- false positive: a BroadcastChannel, not window.postMessage
  channel.postMessage(search === '' ? hash : search);
  channel.close();
  window.close();
}
