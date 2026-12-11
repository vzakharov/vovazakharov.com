import assert from 'node:assert/strict';
import { afterEach, describe, it, mock } from 'node:test';

import { forgotten, opened } from './backend';

const REQUEST = { token: 'drive-token', key: 'k'.repeat(43) };
const SESSION = { publicId: 'p'.repeat(43), session: 'claims.mac' };

/** The Worker answering every request with `response`; returns what it was sent. */
function worker(
  response: () => Response,
): Array<{ path: string; body: unknown }> {
  const sent: Array<{ path: string; body: unknown }> = [];
  mock.method(
    globalThis,
    'fetch',
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = new Request(input, init);
      assert.equal(request.method, 'POST');
      sent.push({
        path: new URL(request.url).pathname,
        body: await request.json(),
      });
      return response();
    },
  );
  return sent;
}

afterEach(() => {
  mock.restoreAll();
});

describe('opened', () => {
  it('posts the token and key to /session, and answers with the session', async () => {
    const sent = worker(() => Response.json(SESSION));
    assert.deepEqual(await opened(REQUEST), SESSION);
    assert.deepEqual(sent, [{ path: '/session', body: REQUEST }]);
  });

  it('answers with the reason a key is refused', async () => {
    worker(() => Response.json({ reason: 'retired' }, { status: 403 }));
    assert.equal(await opened(REQUEST), 'retired');
  });

  it('throws on any other failure', async () => {
    worker(() => Response.json({ error: 'Bad token' }, { status: 401 }));
    await assert.rejects(opened(REQUEST), /401/);
  });
});

describe('forgotten', () => {
  it('posts the token to /forget', async () => {
    const sent = worker(() => new Response(null, { status: 204 }));
    await forgotten('drive-token');
    assert.deepEqual(sent, [
      { path: '/forget', body: { token: 'drive-token' } },
    ]);
  });

  it('throws on a refusal, which /forget never answers with', async () => {
    worker(() => Response.json({ reason: 'banned' }, { status: 403 }));
    await assert.rejects(forgotten('drive-token'), /403/);
  });
});
