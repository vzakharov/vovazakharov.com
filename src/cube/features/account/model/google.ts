import { z } from 'zod';

import {
  base64url,
  base64urlBytes,
  GOOGLE_CLIENT_ID,
  GOOGLE_ISSUERS,
} from '@/cube/shared/backend-protocol';

const AUTH = 'https://accounts.google.com/o/oauth2/v2/auth';

/** The one Drive permission the cube asks: its own hidden folder. */
export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';

/**
 * Where Google's window comes back to. Google sends it nowhere it was not
 * told of: every host serving the cube has this path among the redirect URIs
 * of the cube's OAuth client.
 */
export const SIGNED_IN_PATH = '/cube/signed-in';

/** The channel the window that came back hands Google's answer over on. */
const CHANNEL = 'cube-google';

/** What one sign-in sent Google, for its answer to repeat. */
export type Asked = { state: string; nonce: string };

/** What Google's answer proves: the account, and the cube's Drive folder. */
export type GooglePass = { idToken: string; drive: string };

const GRANTED = z.object({
  state: z.string(),
  id_token: z.string(),
  access_token: z.string(),
  scope: z.string(),
});

const DENIED = z.object({ state: z.string(), error: z.string() });

/** The claims of a Google ID token the browser reads. */
const CLAIMS = z.object({
  iss: z.enum(GOOGLE_ISSUERS),
  aud: z.literal(GOOGLE_CLIENT_ID),
  exp: z.number(),
  nonce: z.string(),
});

/**
 * Checks that a Google ID token is one, for the cube, unexpired at `ms` since
 * the epoch, and answering the sign-in `asked`. Its signature goes unchecked:
 * the Worker verifies it against Google's keys.
 */
function checkIdToken(idToken: string, { nonce }: Asked, ms: number): void {
  const payload = idToken.split('.')[1];
  if (payload === undefined) throw new Error('Not a Google ID token');
  const claims = CLAIMS.parse(
    JSON.parse(new TextDecoder().decode(base64urlBytes(payload))),
  );
  if (claims.exp * 1000 <= ms) throw new Error('The Google sign-in expired');
  if (claims.nonce !== nonce)
    throw new Error('Google’s answer is for another sign-in');
}

/**
 * What Google's answer proves, read off the fragment `hash` the window came
 * back with, at `ms` since the epoch: null when it answers another sign-in,
 * as one in another tab does. Throws on a refusal, and on a grant that leaves
 * out the Drive folder, which Google lets a player untick.
 */
export function passOf(
  hash: string,
  asked: Asked,
  ms: number,
): GooglePass | null {
  const fields = Object.fromEntries(new URLSearchParams(hash.slice(1)));
  if (fields['state'] !== asked.state) return null;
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
  checkIdToken(granted.id_token, asked, ms);
  return { idToken: granted.id_token, drive: granted.access_token };
}

const randomWord = (): string =>
  base64url(crypto.getRandomValues(new Uint8Array(16)));

/** Google's address for one sign-in: the account and the Drive folder at once. */
export const googleUrl = (asked: Asked, origin: string): string =>
  `${AUTH}?${new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID,
    redirect_uri: `${origin}${SIGNED_IN_PATH}`,
    response_type: 'id_token token',
    scope: `openid ${DRIVE_SCOPE}`,
    ...asked,
  })}`;

/** A sign-in under way: Google's answer, and the way to stop waiting for it. */
export type Asking = { answered: Promise<GooglePass>; abandon: () => void };

/**
 * Opens Google's window, so call it within the click that asks: browsers
 * block a window opened later. Its answer comes back over a channel rather
 * than through `window.opener`, which an opener policy on Google's pages may
 * cut. Throws when the browser blocks the window all the same.
 */
export function askGoogle(): Asking {
  const asked: Asked = { state: randomWord(), nonce: randomWord() };
  const channel = new BroadcastChannel(CHANNEL);
  const opened = window.open(
    googleUrl(asked, location.origin),
    'cube-google',
    'popup,width=500,height=640',
  );
  if (opened === null) {
    channel.close();
    throw new Error('The browser blocked Google’s window');
  }
  const answered = new Promise<GooglePass>((resolve, reject) => {
    channel.addEventListener('message', ({ data }: MessageEvent<unknown>) => {
      try {
        const pass = passOf(z.string().parse(data), asked, Date.now());
        if (pass === null) return;
        resolve(pass);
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
  channel.postMessage(hash);
  channel.close();
  window.close();
}
