import assert from 'node:assert/strict';
import { afterEach, describe, it, mock } from 'node:test';

import { FORGET_PATH, SESSION_PATH } from '@/cube/shared/backend-protocol';

import { forgotten, opened } from './backend';

const REQUEST = { token: 'drive-token', key: 'k'.repeat(43) };
const FORGET = { token: 'drive-token', session: 'claims.mac' };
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
    assert.deepEqual(sent, [{ path: SESSION_PATH, body: REQUEST }]);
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
  it('posts the token and session to /forget', async () => {
    const erasure = { isBegunAnew: false };
    const sent = worker(() => Response.json(erasure));
    assert.deepEqual(await forgotten(FORGET), erasure);
    assert.deepEqual(sent, [{ path: FORGET_PATH, body: FORGET }]);
  });

  it('is null where the session is of another Google account', async () => {
    worker(() => Response.json({ reason: 'other' }, { status: 403 }));
    assert.equal(await forgotten(FORGET), null);
  });

  it('throws on a refusal with no session to refuse', async () => {
    worker(() => Response.json({ reason: 'other' }, { status: 403 }));
    await assert.rejects(forgotten({ token: 'drive-token' }), /403/);
  });
});
