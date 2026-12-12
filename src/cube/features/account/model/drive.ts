import { z } from 'zod';

import { base64url, BYTES_32 } from '@/cube/shared/backend-protocol';

const FILE_NAME = 'cube.json';
/** Drive's name for the app's hidden folder, as a space and as a parent. */
const APP_FOLDER = 'appDataFolder';
const FILES = 'https://www.googleapis.com/drive/v3/files';
const UPLOADS = 'https://www.googleapis.com/upload/drive/v3/files';

/** What `cube.json` holds: the player's cube key. */
const KEPT = z.object({ key: BYTES_32 });

const LISTED = z.object({ files: z.array(z.object({ id: z.string() })) });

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
