import assert from 'node:assert/strict';
import { afterEach, describe, it, mock } from 'node:test';

import { BYTES_32 } from '@/cube/shared/backend-protocol';

import { freshKey, keepKey, keptKey } from './cube-key';
import { emptyFolder, readFile, writeFile } from './drive';
import { fakeGoogle, TOKEN } from './google.test-kit';

const KEY = 'k'.repeat(43);
const OTHER_KEY = 'o'.repeat(43);

afterEach(() => {
  mock.restoreAll();
});

describe('the cube key in Drive', () => {
  it('is null where the app folder keeps none', async () => {
    fakeGoogle();
    assert.equal(await keptKey(TOKEN), null);
  });

  it('is kept in cube.json in the app folder and read back', async () => {
    const { folder } = fakeGoogle();
    await keepKey(TOKEN, KEY);
    assert.deepEqual([...folder.keys()], ['cube.json']);
    assert.equal(await keptKey(TOKEN), KEY);
  });

  it('is kept over the one before, in the same file', async () => {
    const { changes } = fakeGoogle();
    await keepKey(TOKEN, KEY);
    await keepKey(TOKEN, OTHER_KEY);
    assert.deepEqual(changes, ['POST cube.json', 'PATCH cube.json']);
    assert.equal(await keptKey(TOKEN), OTHER_KEY);
  });

  it('throws on an answer Drive refuses', async () => {
    fakeGoogle();
    await assert.rejects(keptKey('stale-token'), /401/);
  });
});

describe('the app folder', () => {
  it('keeps each file apart', async () => {
    fakeGoogle();
    await keepKey(TOKEN, KEY);
    await writeFile(TOKEN, 'kept.json', { kept: 'packed' });
    assert.equal(await keptKey(TOKEN), KEY);
    assert.deepEqual(await readFile(TOKEN, 'kept.json'), { kept: 'packed' });
  });

  it('is emptied whole, whatever is there, the key first', async () => {
    const { folder, changes } = fakeGoogle();
    folder.set('kept.json', '{}').set('stray.json', '{}');
    await keepKey(TOKEN, KEY);
    changes.length = 0;
    await emptyFolder(TOKEN);
    assert.equal(folder.size, 0);
    assert.equal(changes[0], 'DELETE cube.json');
    await emptyFolder(TOKEN);
  });
});

describe('freshKey', () => {
  it('is 32 bytes in base64url, new each time', () => {
    const key = freshKey();
    assert.ok(BYTES_32.safeParse(key).success);
    assert.notEqual(freshKey(), key);
  });
});
