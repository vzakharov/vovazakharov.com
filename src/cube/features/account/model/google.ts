import { z } from 'zod';

import { base64url, GOOGLE_CLIENT_ID } from '@/cube/shared/backend-protocol';

const AUTH = 'https://accounts.google.com/o/oauth2/v2/auth';

/**
 * The one permission the cube asks: its own hidden folder in the player's
 * Drive. Asked alone, it takes one Allow, where asked beside sign-in Google
 * shows it as a box the player may leave unticked; the Worker learns whose
 * account it is from Google, by its token.
 */
export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';

/**
 * Where Google's window comes back to. Google sends it nowhere it was not
 * told of: every host serving the cube has this path among the redirect URIs
 * of the cube's OAuth client.
 */
export const SIGNED_IN_PATH = '/cube/signed-in';

/** The channel the window that came back hands Google's answer over on. */
const CHANNEL = 'cube-google';

const GRANTED = z.object({
  state: z.string(),
  access_token: z.string(),
  scope: z.string(),
});

const DENIED = z.object({ state: z.string(), error: z.string() });

/**
 * The Drive token Google's answer carries, read off the fragment `hash` the
 * window came back with: null when it answers another sign-in than `state`,
 * as one in another tab does. Throws on a refusal.
 */
export function driveTokenOf(hash: string, state: string): string | null {
  const fields = Object.fromEntries(new URLSearchParams(hash.slice(1)));
  if (fields['state'] !== state) return null;
  const denied = DENIED.safeParse(fields);
  if (denied.success)
    throw new Error(
      denied.data.error === 'access_denied'
        ? 'Google sign-in was cancelled'
        : `Google answered ${denied.data.error}`,
    );
  const granted = GRANTED.parse(fields);
  if (!granted.scope.split(' ').includes(DRIVE_SCOPE))
    throw new Error('The cube needs its folder in your Google Drive');
  return granted.access_token;
}

/** Google's address for one sign-in, `state` naming it. */
export const googleUrl = (state: string, origin: string): string =>
  `${AUTH}?${new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID,
    redirect_uri: `${origin}${SIGNED_IN_PATH}`,
    response_type: 'token',
    scope: DRIVE_SCOPE,
    state,
  })}`;

/** A sign-in under way: Google's answer, and the way to stop waiting for it. */
export type Asking = { answered: Promise<string>; abandon: () => void };

/**
 * Opens Google's window, so call it within the click that asks: browsers
 * block a window opened later. Its answer comes back over a channel rather
 * than through `window.opener`, which an opener policy on Google's pages may
 * cut. Throws when the browser blocks the window all the same.
 */
export function askGoogle(): Asking {
  const state = base64url(crypto.getRandomValues(new Uint8Array(16)));
  const channel = new BroadcastChannel(CHANNEL);
  const opened = window.open(
    googleUrl(state, location.origin),
    'cube-google',
    'popup,width=500,height=640',
  );
  if (opened === null) {
    channel.close();
    throw new Error('The browser blocked Google’s window');
  }
  const answered = new Promise<string>((resolve, reject) => {
    channel.addEventListener('message', ({ data }: MessageEvent<unknown>) => {
      try {
        const token = driveTokenOf(z.string().parse(data), state);
        if (token === null) return;
        resolve(token);
      } catch (error) {
        reject(error instanceof Error ? error : new Error(String(error)));
      }
      channel.close();
    });
  });
  return {
    answered,
    abandon: () => {
      channel.close();
    },
  };
}

/**
 * Hands Google's answer from the window it came back to over to the page
 * that asked, wipes it from the address and closes the window.
 */
export function relayGoogle(): void {
  const { hash, pathname } = location;
  history.replaceState(null, '', pathname);
  const channel = new BroadcastChannel(CHANNEL);
  // eslint-disable-next-line unicorn/require-post-message-target-origin -- false positive: a BroadcastChannel, not window.postMessage
  channel.postMessage(hash);
  channel.close();
  window.close();
}
