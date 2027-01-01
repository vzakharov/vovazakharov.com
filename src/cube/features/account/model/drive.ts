import { z } from 'zod';

import { PAGE_WORLD } from '@/cube/shared/backend-protocol';

import { revoke } from './grant';

/** Drive's name for the app's hidden folder, as a space and as a parent. */
const APP_FOLDER = 'appDataFolder';
const FILES = 'https://www.googleapis.com/drive/v3/files';
const UPLOADS = 'https://www.googleapis.com/upload/drive/v3/files';

/** The files a world keeps in the folder: the player's cube key there, and what they keep. */
const FILE_NAMES = ['cube.json', 'kept.json'] as const;

type FileName = (typeof FILE_NAMES)[number];

const listedSchema = z.object({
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
async function listed(
  token: string,
): Promise<z.infer<typeof listedSchema>['files']> {
  const query = new URLSearchParams({
    spaces: APP_FOLDER,
    fields: 'files(id,name)',
    pageSize: '1000',
  });
  const answer = await drive(token, `${FILES}?${query}`);
  return listedSchema.parse(await answer.json()).files;
}

const jsonBlob = (value: unknown): Blob =>
  new Blob([JSON.stringify(value)], { type: 'application/json' });

/** What one world keeps in a player's app folder, which every world shares. */
type WorldFolder = {
  /** The JSON kept as `name`, or null where none is. */
  read: (token: string, name: FileName) => Promise<unknown>;
  /** Keeps `value` as `name`, over any kept before. */
  write: (token: string, name: FileName, value: unknown) => Promise<void>;
  /** Deletes what is kept as `name`, if anything is. */
  drop: (token: string, name: FileName) => Promise<void>;
  /**
   * Deletes this world's files and no other's. What the player keeps goes
   * before the key, so that a deletion cut short never leaves it to whoever
   * signs in next with no key there to be refused; and again after the key,
   * since a page signed in elsewhere writes until that is gone. The live world
   * alone then ends the cube's access at Google: that access is one for all
   * worlds, and ending it from any other would cut live players off.
   */
  erase: (token: string) => Promise<void>;
};

/** The folder as `world` has it: every world but the live one starts its files' names with its own. */
export function folderOf(world: string): WorldFolder {
  const isLive = world === 'live';
  const named = (name: FileName): string =>
    isLive ? name : `${world}-${name}`;

  const idOf = async (
    token: string,
    name: FileName,
  ): Promise<string | null> => {
    const files = await listed(token);
    return files.find((file) => file.name === named(name))?.id ?? null;
  };

  const drop = async (token: string, name: FileName): Promise<void> => {
    const files = await listed(token);
    await Promise.all(
      files
        .filter((file) => file.name === named(name))
        .map(async ({ id }) =>
          drive(token, `${FILES}/${id}`, { method: 'DELETE' }),
        ),
    );
  };

  return {
    drop,
    read: async (token, name) => {
      const id = await idOf(token, name);
      if (id === null) return null;
      const file = await drive(token, `${FILES}/${id}?alt=media`);
      const kept: unknown = await file.json();
      return kept;
    },
    write: async (token, name, value) => {
      const content = jsonBlob(value);
      const id = await idOf(token, name);
      if (id !== null) {
        await drive(token, `${UPLOADS}/${id}?uploadType=media`, {
          method: 'PATCH',
          body: content,
        });
        return;
      }
      const body = new FormData();
      body.append(
        'metadata',
        jsonBlob({ name: named(name), parents: [APP_FOLDER] }),
      );
      body.append('file', content);
      await drive(token, `${UPLOADS}?uploadType=multipart`, {
        method: 'POST',
        body,
      });
    },
    erase: async (token) => {
      const [key, kept] = FILE_NAMES;
      await drop(token, kept);
      await drop(token, key);
      await drop(token, kept);
      if (isLive) await revoke(token);
    },
  };
}

/** The folder of the world this page is built for. */
export const folder = folderOf(PAGE_WORLD);
