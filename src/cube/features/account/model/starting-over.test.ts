import assert from 'node:assert/strict';
import { beforeEach, describe, it, mock } from 'node:test';
import { z } from 'zod';

import { pick } from '@/kernel/shared/lib/collections';

import {
  FORGET_PATH,
  GOOGLE_PATH,
  type Refusal,
  SESSION_PATH,
  sessionRequestSchema,
} from '@/cube/shared/backend-protocol';

import { heldNow, signIn, startOver } from './account';
import { ME, services, settled } from './erasing.test-kit';
import { DRIVE_SCOPE } from './google';
import { type FakeGoogle, TOKEN } from './google.test-kit';

const OLD = 'o'.repeat(43);
const NEW = 'n'.repeat(43);
const MAP = JSON.stringify({ kept: 'a map' });

/** The account's record at the Worker, its keys as they are. */
const record = { current: '', retired: [''] };
/** Whether Drive deletes what it is asked to. */
let isDeleting = true;
let google: FakeGoogle;

/** The Worker's answer to `key`, which an account holding none takes. */
function admitted(key: string): Response {
  const refused = (reason: Refusal): Response =>
    Response.json({ reason }, { status: 403 });
  if (record.retired.includes(key)) return refused('retired');
  if (record.current !== '' && record.current !== key) return refused('other');
  record.current = key;
  return Response.json({ publicId: key, ...pick(ME, 'session') });
}

/** Google's answer with nothing to open Drive by later: the page then leaves the map there be. */
const passing = (): Response =>
  Response.json({ access_token: TOKEN, expires_in: 3599, scope: DRIVE_SCOPE });

/** Has the account hold `current`, every one of `retired` refused, and its Drive a map beside `inDrive`. */
function begunWith(
  current: string,
  retired: string[],
  inDrive: string | null,
): void {
  Object.assign(record, { current, retired });
  google.folder.clear();
  google.folder.set('local-kept.json', MAP);
  keyIn(inDrive);
}

function keyIn(key: string | null): void {
  if (key !== null)
    google.folder.set('local-cube.json', JSON.stringify({ key }));
}

const keyInDrive = (): string =>
  z
    .object({ key: z.string() })
    .parse(JSON.parse(google.folder.get('local-cube.json') ?? 'null')).key;

const mapInDrive = (): string | undefined =>
  google.folder.get('local-kept.json');

beforeEach(() => {
  ({ google } = services());
  isDeleting = true;
  const behind = globalThis.fetch;
  mock.method(
    globalThis,
    'fetch',
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = new Request(input, init);
      const { pathname } = new URL(request.url);
      if (request.method === 'DELETE' && !isDeleting)
        return new Response(null, { status: 503 });
      if (pathname === FORGET_PATH && record.current !== '') {
        record.retired.push(record.current);
        record.current = '';
      }
      if (pathname === GOOGLE_PATH) return passing();
      if (pathname !== SESSION_PATH) return behind(request);
      return admitted(sessionRequestSchema.parse(await request.json()).key);
    },
  );
});

describe('starting over', () => {
  it('clears the map of a player whose data was deleted', async () => {
    begunWith('', [OLD], OLD);
    assert.deepEqual(await settled(signIn), {
      at: 'refused',
      reason: 'retired',
    });
    assert.equal(mapInDrive(), MAP);
    assert.deepEqual(await settled(startOver), { at: 'idle' });
    assert.equal(mapInDrive(), undefined);
    assert.equal(heldNow().identity?.id, keyInDrive());
    assert.notEqual(keyInDrive(), OLD);
  });

  it('can be tried again whole where the map could not be cleared', async () => {
    begunWith('', [OLD], OLD);
    await settled(signIn);
    isDeleting = false;
    assert.equal((await settled(startOver)).at, 'failed');
    assert.equal(keyInDrive(), OLD);
    isDeleting = true;
    assert.deepEqual(await settled(signIn), {
      at: 'refused',
      reason: 'retired',
    });
    assert.deepEqual(await settled(startOver), { at: 'idle' });
    assert.equal(mapInDrive(), undefined);
  });

  it('keeps the map of a player who only lost their key', async () => {
    begunWith(OLD, [], null);
    assert.deepEqual(await settled(signIn), { at: 'refused', reason: 'other' });
    assert.deepEqual(await settled(startOver), { at: 'idle' });
    assert.equal(mapInDrive(), MAP);
  });

  for (const { after, current, retired, inDrive } of [
    { after: 'a deletion', current: '', retired: [OLD], inDrive: OLD },
    { after: 'a lost key', current: OLD, retired: [], inDrive: null },
  ]) {
    it(`signs in as the player another browser has started over as since ${after}`, async () => {
      begunWith(current, retired, inDrive);
      assert.equal((await settled(signIn)).at, 'refused');
      begunWith(NEW, [OLD], NEW);
      assert.deepEqual(await settled(startOver), { at: 'idle' });
      assert.equal(heldNow().identity?.id, NEW);
      assert.deepEqual(record, { current: NEW, retired: [OLD] });
      assert.equal(keyInDrive(), NEW);
      assert.equal(mapInDrive(), MAP);
    });
  }
});
