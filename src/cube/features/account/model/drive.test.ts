import assert from 'node:assert/strict';
import { afterEach, describe, it, mock } from 'node:test';

import { keepKey, keptKey } from './cube-key';
import { folderOf } from './drive';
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

  it('is kept in local-cube.json in the app folder and read back', async () => {
    const { folder } = fakeGoogle();
    await keepKey(TOKEN, KEY);
    assert.deepEqual([...folder.keys()], ['local-cube.json']);
    assert.equal(await keptKey(TOKEN), KEY);
  });

  it('is kept over the one before, in the same file', async () => {
    const { changes } = fakeGoogle();
    await keepKey(TOKEN, KEY);
    await keepKey(TOKEN, OTHER_KEY);
    assert.deepEqual(changes, [
      'POST local-cube.json',
      'PATCH local-cube.json',
    ]);
    assert.equal(await keptKey(TOKEN), OTHER_KEY);
  });

  it('throws on an answer Drive refuses', async () => {
    fakeGoogle();
    await assert.rejects(keptKey('stale-token'), /401/);
  });
});

describe('the app folder', () => {
  const LIVE = ['cube.json', 'kept.json'];
  const PREVIEW = ['preview-cube.json', 'preview-kept.json'];
  const SECOND = ['preview2-cube.json', 'preview2-kept.json'];

  it('keeps each world’s files apart', async () => {
    const google = fakeGoogle();
    const [live, preview, second] = [
      folderOf('live'),
      folderOf('preview'),
      folderOf('preview2'),
    ];
    await live.write(TOKEN, 'cube.json', { key: KEY });
    await live.write(TOKEN, 'kept.json', { kept: 'live' });
    assert.deepEqual([...google.folder.keys()], LIVE);
    assert.equal(await preview.read(TOKEN, 'cube.json'), null);
    await preview.write(TOKEN, 'cube.json', { key: OTHER_KEY });
    await preview.write(TOKEN, 'kept.json', { kept: 'preview' });
    assert.deepEqual([...google.folder.keys()], [...LIVE, ...PREVIEW]);
    assert.equal(await second.read(TOKEN, 'cube.json'), null);
    assert.deepEqual(await live.read(TOKEN, 'cube.json'), { key: KEY });
    assert.deepEqual(await live.read(TOKEN, 'kept.json'), { kept: 'live' });
  });

  for (const { world, own, others, after } of [
    {
      world: 'live',
      own: LIVE,
      others: [...PREVIEW, ...SECOND],
      after: ['REVOKE'],
    },
    { world: 'preview', own: PREVIEW, others: [...LIVE, ...SECOND], after: [] },
    {
      world: 'preview2',
      own: SECOND,
      others: [...LIVE, ...PREVIEW],
      after: [],
    },
  ]) {
    it(`the deletion in ${world} takes its own files alone, the key last`, async () => {
      const google = fakeGoogle();
      for (const name of [...others, ...own].toReversed())
        google.folder.set(name, '{}');
      await folderOf(world).erase(TOKEN);
      assert.deepEqual([...google.folder.keys()].toSorted(), others);
      assert.deepEqual(google.changes, [
        ...own.toReversed().map((name) => `DELETE ${name}`),
        ...after,
      ]);
      await folderOf(world).erase(TOKEN);
    });
  }

  it('the deletion takes what another page wrote before the key was gone', async () => {
    const google = fakeGoogle();
    const { folder } = google;
    for (const name of LIVE) folder.set(name, '{}');
    const taken = folder.delete.bind(folder);
    mock.method(folder, 'delete', (name: string) => {
      if (name === 'cube.json') folder.set('kept.json', '{}');
      return taken(name);
    });
    await folderOf('live').erase(TOKEN);
    assert.deepEqual([...folder.keys()], []);
  });
});
