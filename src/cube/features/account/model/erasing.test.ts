import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';

import { pick } from '@/kernel/shared/lib/collections';

import { keeping } from '@/cube/shared/keeping';
import { roomsOf } from '@/cube/shared/keeping/index.test-only';

import { cancel, confirmErase, expire, heldNow } from './account';
import {
  askedOfGoogle,
  begun,
  comeBack,
  erased,
  ME,
  page,
  popup,
  services,
  stored,
} from './erasing.test-kit';
import { TOKEN } from './google.test-kit';

describe('deleting the player’s data', () => {
  beforeEach(begun);

  afterEach(() => {
    mock.restoreAll();
  });

  it('closes Google’s window once cancelled, and has one finished all the same say it was for nothing', async () => {
    const { google } = services();
    popup.isSlow = true;
    page.search = '';
    confirmErase();
    await askedOfGoogle();
    assert.deepEqual(heldNow().step, { at: 'google' });
    cancel();
    assert.deepEqual(heldNow().step, { at: 'idle' });
    assert.equal(popup.closed, 1);
    comeBack();
    assert.equal(popup.unheard, 1);
    popup.isSlow = false;
    assert.deepEqual(google.changes, []);
    assert.deepEqual(heldNow().identity, ME);
  });

  it('deletes nothing where Google’s account is not the player’s', async () => {
    const { google, forgetting } = services();
    forgetting.status = 403;
    assert.deepEqual(await erased(), { at: 'mismatched' });
    assert.deepEqual(google.changes, ['forget']);
    assert.deepEqual(heldNow().identity, ME);
    assert.deepEqual(await roomsOf(keeping), [1]);
    cancel();
    assert.deepEqual(heldNow().identity, ME);
  });

  it('keeps the key where the server failed', async () => {
    const { google, forgetting } = services();
    forgetting.status = 500;
    assert.equal((await erased()).at, 'failed');
    assert.deepEqual(google.changes, ['forget']);
    assert.deepEqual(heldNow().identity, ME);
    assert.deepEqual(await roomsOf(keeping), [1]);
  });

  it('tells the server first, and can be tried again where Drive failed', async () => {
    const { google, told, forgetting } = services();
    google.isUp = false;
    forgetting.meanwhile = () => {
      expire(ME.session);
    };
    const failed = await erased();
    assert.ok(failed.at === 'failed' && failed.intent === 'erase');
    assert.deepEqual(google.changes, ['forget']);
    assert.deepEqual(heldNow().identity, ME);
    google.isUp = true;
    assert.deepEqual(await erased(), {
      at: 'erased',
      player: ME.id,
      isBegunAnew: false,
    });
    assert.deepEqual(google.changes, [
      'forget',
      'forget',
      'DELETE local-cube.json',
      'DELETE local-kept.json',
    ]);
    const forget = { token: TOKEN, ...pick(ME, 'session') };
    assert.deepEqual(told, [forget, forget]);
    assert.equal(heldNow().identity, null);
    assert.equal(stored.size, 0);
    assert.deepEqual((await keeping.all(ME.id))?.seen, []);
  });
});
