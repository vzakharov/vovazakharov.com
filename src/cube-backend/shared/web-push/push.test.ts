import assert from 'node:assert/strict';
import { beforeEach, describe, it, mock } from 'node:test';
import { z } from 'zod';

import { base64urlBytes, pushKeySchema } from '@/cube/shared/backend-protocol';
import { HOUR_MS } from '@/cube/shared/lib/clock';

import { newPushKey } from './key';
import { pusherBy } from './push';

const MOZILLA = 'https://updates.push.services.mozilla.com';
const APPLE = 'https://web.push.apple.com';
const NOON = Date.UTC(2026, 11, 23, 12);

const claimsSchema = z.strictObject({
  aud: z.string(),
  exp: z.number(),
  sub: z.string(),
});

const key = await newPushKey();
const clock = { now: NOON };
const service = { answers: 201, heard: new Array<Request>() };

const jsonOf = (text: string): unknown =>
  JSON.parse(new TextDecoder().decode(base64urlBytes(text)));

/** What the last push but `back` was signed with, checked by the key it names. */
async function signedWith(back = 0) {
  const said = service.heard.at(-1 - back)?.headers.get('Authorization') ?? '';
  const [, head = '', body = '', signature = '', publicKey = ''] =
    /^vapid t=([\w-]+)\.([\w-]+)\.([\w-]+), k=([\w-]+)$/.exec(said) ?? [];
  assert.equal(publicKey, key.publicKey);
  const verifying = await crypto.subtle.importKey(
    'raw',
    base64urlBytes(publicKey),
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['verify'],
  );
  assert.ok(
    await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      verifying,
      base64urlBytes(signature),
      new TextEncoder().encode(`${head}.${body}`),
    ),
  );
  assert.deepEqual(jsonOf(head), { typ: 'JWT', alg: 'ES256' });
  return { said, claims: claimsSchema.parse(jsonOf(body)) };
}

describe('pushing to a browser', async () => {
  mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    await Promise.resolve(service.heard.push(new Request(url, init)));
    return new Response(null, { status: service.answers });
  });
  const push = await pusherBy(key, () => clock.now);

  beforeEach(() => {
    clock.now = NOON;
    service.answers = 201;
    service.heard = [];
  });

  it('is by a key a browser takes', () => {
    assert.ok(pushKeySchema.safeParse(key.publicKey).success);
    assert.equal(base64urlBytes(key.publicKey)[0], 4);
  });

  it('is signed for its service alone, for less than a day, and carries nothing', async () => {
    assert.equal(await push(`${MOZILLA}/wpush/v2/abc`, 1200), 'sent');
    const [heard] = service.heard;
    assert.equal(heard?.method, 'POST');
    assert.equal(heard.headers.get('TTL'), '1200');
    assert.equal(await heard.text(), '');
    const { claims } = await signedWith();
    assert.equal(claims.aud, MOZILLA);
    assert.ok(claims.exp > NOON / 1000);
    assert.ok(claims.exp < (NOON + 24 * HOUR_MS) / 1000);
  });

  it('is signed anew no more than once an hour, and for each service', async () => {
    await push(`${MOZILLA}/one`, 60);
    clock.now += 2 * HOUR_MS;
    await push(`${MOZILLA}/two`, 60);
    await push(`${APPLE}/three`, 60);
    assert.equal((await signedWith(2)).said, (await signedWith(1)).said);
    assert.equal((await signedWith()).claims.aud, APPLE);
    clock.now += 9 * HOUR_MS;
    await push(`${MOZILLA}/four`, 60);
    assert.ok((await signedWith()).claims.exp > clock.now / 1000);
    assert.notEqual((await signedWith()).said, (await signedWith(3)).said);
  });

  for (const status of [404, 410])
    it(`says so where no browser answers to the address, by ${status}`, async () => {
      service.answers = status;
      assert.equal(await push(`${MOZILLA}/gone`, 60), 'gone');
    });

  for (const status of [302, 403, 429, 500])
    it(`fails on ${status}, and names no address`, async () => {
      service.answers = status;
      await assert.rejects(push(`${MOZILLA}/secret`, 60), {
        message: `A push service answered ${status}`,
      });
    });

  it('goes to no address but a push service’s', async () => {
    await assert.rejects(push('https://evil.example/', 60));
    assert.deepEqual(service.heard, []);
  });
});
