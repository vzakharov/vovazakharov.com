import { z } from 'zod';

import {
  base64url,
  BYTES_32,
  GOOGLE_CLIENT_ID,
} from '@/cube/shared/backend-protocol';

/** The one Drive permission the cube asks: its own hidden folder. */
const SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const FILE_NAME = 'cube.json';
/** Drive's name for the app's hidden folder, as a space and as a parent. */
const APP_FOLDER = 'appDataFolder';
const FILES = 'https://www.googleapis.com/drive/v3/files';
const UPLOADS = 'https://www.googleapis.com/upload/drive/v3/files';

/** What `cube.json` holds: the player's cube key. */
const KEPT = z.object({ key: BYTES_32 });

const LISTED = z.object({ files: z.array(z.object({ id: z.string() })) });

/** What Google's token popup hands its callback, granted or not. */
const TOKEN_ANSWER = z.object({
  access_token: z.string().optional(),
  scope: z.string().optional(),
  error: z.string().optional(),
});

/** The part of Google Identity Services' `google.accounts.oauth2` the cube calls. */
type OAuth2 = {
  initTokenClient: (config: object) => {
    requestAccessToken: (options: object) => void;
  };
};

function isOAuth2(oauth2: unknown): oauth2 is OAuth2 {
  return (
    typeof oauth2 === 'object' &&
    oauth2 !== null &&
    typeof Reflect.get(oauth2, 'initTokenClient') === 'function'
  );
}

/** `google.accounts.oauth2`, once the sign-in button's script has run. */
function googleOAuth2(): OAuth2 {
  const oauth2: unknown = Reflect.get(
    Reflect.get(Reflect.get(globalThis, 'google') ?? {}, 'accounts') ?? {},
    'oauth2',
  );
  if (!isOAuth2(oauth2)) throw new Error('Google’s sign-in script is not here');
  return oauth2;
}

/**
 * A token for the player's Drive folder, from Google's popup, kept on the
 * Google account `sub` names. The popup opens before the first `await`, so a
 * click handler that calls this opens it within its click, as browsers ask.
 */
export async function driveToken(sub: string): Promise<string> {
  const oauth2 = googleOAuth2();
  const answer = await new Promise<unknown>((resolve, reject) => {
    oauth2
      .initTokenClient({
        client_id: GOOGLE_CLIENT_ID,
        scope: SCOPE,
        login_hint: sub,
        callback: resolve,
        error_callback: () => {
          reject(new Error('Google Drive’s window closed'));
        },
      })
      .requestAccessToken({});
  });
  const { access_token: token, scope, error } = TOKEN_ANSWER.parse(answer);
  if (token === undefined || !(scope ?? '').split(' ').includes(SCOPE))
    throw new Error(error ?? 'The cube needs its folder in your Google Drive');
  return token;
}

/** `url` fetched with the Drive `token`; throws on any answer but success. */
async function drive(
  token: string,
  url: string,
  init: RequestInit = {},
): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  const response = await fetch(url, { ...init, headers });
  if (!response.ok) throw new Error(`Google Drive answered ${response.status}`);
  return response;
}

/** The ID of `cube.json` in the player's app folder, or null with none there. */
async function fileId(token: string): Promise<string | null> {
  const query = new URLSearchParams({
    spaces: APP_FOLDER,
    q: `name = '${FILE_NAME}'`,
    fields: 'files(id)',
  });
  const listed = await drive(token, `${FILES}?${query}`);
  return LISTED.parse(await listed.json()).files[0]?.id ?? null;
}

/** The cube key the player's Drive keeps, or null where it keeps none. */
export async function keptKey(token: string): Promise<string | null> {
  const id = await fileId(token);
  if (id === null) return null;
  const file = await drive(token, `${FILES}/${id}?alt=media`);
  return KEPT.parse(await file.json()).key;
}

const jsonBlob = (value: unknown): Blob =>
  new Blob([JSON.stringify(value)], { type: 'application/json' });

/** Keeps `key` in the player's Drive, over any key it kept before. */
export async function keepKey(token: string, key: string): Promise<void> {
  const content = jsonBlob({ key });
  const id = await fileId(token);
  if (id !== null) {
    await drive(token, `${UPLOADS}/${id}?uploadType=media`, {
      method: 'PATCH',
      body: content,
    });
    return;
  }
  const body = new FormData();
  body.append('metadata', jsonBlob({ name: FILE_NAME, parents: [APP_FOLDER] }));
  body.append('file', content);
  await drive(token, `${UPLOADS}?uploadType=multipart`, {
    method: 'POST',
    body,
  });
}

/** Deletes the cube key from the player's Drive, if it keeps one. */
export async function dropKey(token: string): Promise<void> {
  const id = await fileId(token);
  if (id !== null) await drive(token, `${FILES}/${id}`, { method: 'DELETE' });
}

/** A new cube key: 32 random bytes. */
export const freshKey = (): string =>
  base64url(crypto.getRandomValues(new Uint8Array(32)));
