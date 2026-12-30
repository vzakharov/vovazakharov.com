import assert from 'node:assert/strict';
import { mock } from 'node:test';
import { z } from 'zod';

import { GOOGLE_PATH } from '@/cube/shared/backend-protocol';
import { unpack } from '@/cube/shared/console';
import { keptCopySchema } from '@/cube/shared/keeping';

import { DRIVE_SCOPE } from './google';

/** An access token the fake Google opens the player's Drive to, as `REFRESH` gets it. */
export const TOKEN = 'drive-token';

/** The refresh token the fake Google honours, until it is told to withdraw it. */
export const REFRESH = 'refresh-token';

const askedSchema = z.object({
  refresh: z.string().optional(),
  code: z.string().optional(),
});

/** The player's Google, behind the cube's Worker and Drive's API. */
export type FakeGoogle = {
  /** The app folder: each file's text, by its name. */
  folder: Map<string, string>;
  /** Every request that changed anything, in order: of Drive as `method name`, `REVOKE` of Google. */
  changes: string[];
  /** Whether Drive answers. */
  isUp: boolean;
  /** Whether Google honours `REFRESH` and the code. */
  isHonoured: boolean;
};

/** The rooms the Drive copy has, by how far along they are. */
export async function roomsInDrive({ folder }: FakeGoogle): Promise<number[]> {
  const text = folder.get('local-kept.json');
  if (text === undefined) return [];
  const { kept } = z.object({ kept: z.string() }).parse(JSON.parse(text));
  const { seen } = keptCopySchema.parse(await unpack(kept));
  return seen.map(({ x }) => Number(x)).toSorted((a, b) => a - b);
}

/** Stands in for the Worker's `/google`, Google's revoking and Drive's app folder. */
export function fakeGoogle(): FakeGoogle {
  const google: FakeGoogle = {
    folder: new Map(),
    changes: [],
    isUp: true,
    isHonoured: true,
  };
  const { folder, changes } = google;

  const granted = async (request: Request): Promise<Response> => {
    const { code } = askedSchema.parse(await request.json());
    const { isHonoured } = google;
    return isHonoured
      ? Response.json({
          access_token: TOKEN,
          expires_in: 3599,
          scope: DRIVE_SCOPE,
          ...(code !== undefined && { refresh_token: REFRESH }),
        })
      : Response.json({ error: 'No longer honoured' }, { status: 401 });
  };

  /** Drive's API, a file's ID being its name. */
  const drive = async (request: Request): Promise<Response> => {
    const { isUp } = google;
    if (!isUp) return new Response(null, { status: 503 });
    if (request.headers.get('Authorization') !== `Bearer ${TOKEN}`)
      return new Response(null, { status: 401 });
    const { method } = request;
    const url = new URL(request.url);
    const id = url.pathname.split('/').at(-1) ?? '';
    if (method === 'GET' && id === 'files') {
      assert.equal(url.searchParams.get('spaces'), 'appDataFolder');
      return Response.json({
        files: [...folder.keys()].map((name) => ({ id: name, name })),
      });
    }
    if (method === 'GET') return new Response(folder.get(id) ?? null);
    if (method === 'DELETE') {
      changes.push(`DELETE ${id}`);
      folder.delete(id);
      return new Response(null, { status: 204 });
    }
    if (method === 'PATCH') {
      changes.push(`PATCH ${id}`);
      folder.set(id, await request.text());
      return Response.json({ id });
    }
    const form = await request.formData();
    const metadata = form.get('metadata');
    const content = form.get('file');
    assert.ok(metadata instanceof Blob && content instanceof Blob);
    const { name, parents } = z
      .object({ name: z.string(), parents: z.array(z.string()) })
      .parse(JSON.parse(await metadata.text()));
    assert.deepEqual(parents, ['appDataFolder']);
    changes.push(`POST ${name}`);
    folder.set(name, await content.text());
    return Response.json({ id: name });
  };

  mock.method(
    globalThis,
    'fetch',
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = new Request(input, init);
      const { pathname, hostname } = new URL(request.url);
      if (pathname === GOOGLE_PATH) return granted(request);
      if (pathname === '/revoke') {
        changes.push('REVOKE');
        return new Response(null, { status: 200 });
      }
      return hostname === 'www.googleapis.com'
        ? drive(request)
        : new Response(null, { status: 404 });
    },
  );
  return google;
}
