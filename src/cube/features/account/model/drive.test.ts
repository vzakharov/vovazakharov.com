import assert from 'node:assert/strict';
import { afterEach, describe, it, mock } from 'node:test';

import { BYTES_32 } from '@/cube/shared/backend-protocol';

import { dropKey, freshKey, keepKey, keptKey } from './drive';

const TOKEN = 'drive-token';
const KEY = 'k'.repeat(43);
const OTHER_KEY = 'o'.repeat(43);

/**
 * The player's Drive app folder behind Google's API, as the module's requests
 * reach it: each file's content by its ID.
 */
function fakeDrive(): Map<string, string> {
  const files = new Map<string, string>();
  mock.method(
    globalThis,
    'fetch',
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = new Request(input, init);
      const url = new URL(request.url);
      if (request.headers.get('Authorization') !== `Bearer ${TOKEN}`)
        return new Response(null, { status: 401 });
      const id = url.pathname.split('/').at(-1) ?? '';
      if (request.method === 'GET' && id === 'files') {
        assert.equal(url.searchParams.get('spaces'), 'appDataFolder');
        return Response.json({
          files: [...files.keys()].map((at) => ({ id: at })),
        });
      }
      if (request.method === 'GET') return new Response(files.get(id) ?? null);
      if (request.method === 'PATCH') {
        files.set(id, await request.text());
        return Response.json({ id });
      }
      if (request.method === 'DELETE') {
        files.delete(id);
        return new Response(null, { status: 204 });
      }
      const form = await request.formData();
      const metadata = form.get('metadata');
      assert.ok(metadata instanceof Blob);
      assert.deepEqual(JSON.parse(await metadata.text()), {
        name: 'cube.json',
        parents: ['appDataFolder'],
      });
      const content = form.get('file');
      assert.ok(content instanceof Blob);
      files.set(`file-${files.size}`, await content.text());
      return Response.json({});
    },
  );
  return files;
}

afterEach(() => {
  mock.restoreAll();
});

describe('the cube key in Drive', () => {
  it('is null where the app folder keeps none', async () => {
    fakeDrive();
    assert.equal(await keptKey(TOKEN), null);
  });

  it('is kept in cube.json in the app folder and read back', async () => {
    const files = fakeDrive();
    await keepKey(TOKEN, KEY);
    assert.equal(files.size, 1);
    assert.equal(await keptKey(TOKEN), KEY);
  });

  it('is kept over the one before, in the same file', async () => {
    const files = fakeDrive();
    await keepKey(TOKEN, KEY);
    await keepKey(TOKEN, OTHER_KEY);
    assert.equal(files.size, 1);
    assert.equal(await keptKey(TOKEN), OTHER_KEY);
  });

  it('is gone once dropped, and dropping none is no error', async () => {
    const files = fakeDrive();
    await keepKey(TOKEN, KEY);
    await dropKey(TOKEN);
    assert.equal(files.size, 0);
    await dropKey(TOKEN);
  });

  it('throws on an answer Drive refuses', async () => {
    fakeDrive();
    await assert.rejects(keptKey('stale-token'), /401/);
  });
});

describe('freshKey', () => {
  it('is 32 bytes in base64url, new each time', () => {
    const key = freshKey();
    assert.ok(BYTES_32.safeParse(key).success);
    assert.notEqual(freshKey(), key);
  });
});
