import { z } from 'zod';

/** Drive's name for the app's hidden folder, as a space and as a parent. */
const APP_FOLDER = 'appDataFolder';
const FILES = 'https://www.googleapis.com/drive/v3/files';
const UPLOADS = 'https://www.googleapis.com/upload/drive/v3/files';

/** The files the cube keeps in its folder: the player's cube key, and what they keep. */
const FILE_NAMES = ['cube.json', 'kept.json'] as const;

export type FileName = (typeof FILE_NAMES)[number];

const LISTED = z.object({
  files: z.array(z.object({ id: z.string(), name: z.string() })),
});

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

/** The files in the player's app folder. */
async function listed(token: string): Promise<z.infer<typeof LISTED>['files']> {
  const query = new URLSearchParams({
    spaces: APP_FOLDER,
    fields: 'files(id,name)',
    pageSize: '1000',
  });
  const answer = await drive(token, `${FILES}?${query}`);
  return LISTED.parse(await answer.json()).files;
}

async function fileId(token: string, name: FileName): Promise<string | null> {
  const files = await listed(token);
  return files.find((file) => file.name === name)?.id ?? null;
}

/** The JSON the player's app folder keeps as `name`, or null where it keeps none. */
export async function readFile(
  token: string,
  name: FileName,
): Promise<unknown> {
  const id = await fileId(token, name);
  if (id === null) return null;
  const file = await drive(token, `${FILES}/${id}?alt=media`);
  return file.json();
}

const jsonBlob = (value: unknown): Blob =>
  new Blob([JSON.stringify(value)], { type: 'application/json' });

/** Keeps `value` as `name` in the player's app folder, over any kept before. */
export async function writeFile(
  token: string,
  name: FileName,
  value: unknown,
): Promise<void> {
  const content = jsonBlob(value);
  const id = await fileId(token, name);
  if (id !== null) {
    await drive(token, `${UPLOADS}/${id}?uploadType=media`, {
      method: 'PATCH',
      body: content,
    });
    return;
  }
  const body = new FormData();
  body.append('metadata', jsonBlob({ name, parents: [APP_FOLDER] }));
  body.append('file', content);
  await drive(token, `${UPLOADS}?uploadType=multipart`, {
    method: 'POST',
    body,
  });
}

/**
 * Deletes everything in the player's app folder, whatever put it there, the
 * key first: a page signed in elsewhere writes nothing where there is no key.
 */
export async function emptyFolder(token: string): Promise<void> {
  const files = await listed(token);
  const drop = async (dropped: typeof files): Promise<void> => {
    await Promise.all(
      dropped.map(async ({ id }) =>
        drive(token, `${FILES}/${id}`, { method: 'DELETE' }),
      ),
    );
  };
  const [key] = FILE_NAMES;
  await drop(files.filter(({ name }) => name === key));
  await drop(files.filter(({ name }) => name !== key));
}
