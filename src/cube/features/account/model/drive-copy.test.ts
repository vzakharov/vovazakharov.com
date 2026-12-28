import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';
import { setImmediate } from 'node:timers/promises';

<<<<<<< HEAD
import { pack, unpack } from '@/cube/shared/console';
import { type Kept, keptCopySchema } from '@/cube/shared/keeping';
=======
import { pack } from '@/cube/shared/console';
import type { Kept } from '@/cube/shared/keeping';
>>>>>>> origin/main
import {
  ANNA,
  freshBrowser,
  pageOf,
  room,
  roomsOf,
} from '@/cube/shared/keeping/index.test-only';
import type { Opener } from '@/cube/entities/player';

import { markOf } from './cube-key';
import { driveCopy, type DriveState } from './drive-copy';
import { united } from './drive-union';
import {
  type FakeGoogle,
  fakeGoogle,
  REFRESH,
  roomsInDrive,
} from './google.test-kit';

const KEY = 'k'.repeat(43);
const NEW_KEY = 'n'.repeat(43);

const NONE: Kept = { seen: [], switches: [] };

<<<<<<< HEAD
/** The rooms the Drive copy has, by how far along they are. */
async function roomsInDrive({ folder }: FakeGoogle): Promise<number[]> {
  const text = folder.get('local-kept.json');
  if (text === undefined) return [];
  const { kept } = z.object({ kept: z.string() }).parse(JSON.parse(text));
  const { seen } = keptCopySchema.parse(await unpack(kept));
  return seen.map(({ x }) => Number(x)).toSorted((a, b) => a - b);
}

=======
>>>>>>> origin/main
const inDrive = async (kept: Kept): Promise<string> =>
  JSON.stringify({ kept: await pack(kept) });

/** Leaves `key` as the cube key in the player's Drive. */
const putKey = ({ folder }: FakeGoogle, key: string): void => {
  folder.set('local-cube.json', JSON.stringify({ key }));
};

/** Anna's page with her Drive open to it, in a browser of its own. */
async function annasPage(rooms: readonly number[] = []) {
  const keeping = await pageOf(ANNA);
  await keeping.see(rooms.map((x) => room(x)));
  const states: DriveState[] = [];
  const tell = (state: DriveState): void => {
    states.push(state);
  };
  const copy = driveCopy(keeping, tell, united);
  return { keeping, copy, states };
}

/** Lets whatever is ready run. */
const turn = async (): Promise<unknown> => setImmediate();

/** Settles once `states` has been told of `times` times. */
async function toldOf(
  states: readonly unknown[],
  times: number,
): Promise<void> {
  if (states.length >= times) return;
  await turn();
  await toldOf(states, times);
}

let google: FakeGoogle;
let opener: Opener;
let reported: unknown[];

beforeEach(async () => {
  opener = { refresh: REFRESH, mark: await markOf(KEY) };
  mock.timers.enable({ apis: ['setTimeout'] });
  freshBrowser();
  google = fakeGoogle();
  putKey(google, KEY);
  reported = [];
  Object.assign(globalThis, {
    reportError: (error: unknown) => reported.push(error),
  });
});

afterEach(() => {
  mock.restoreAll();
  mock.timers.reset();
});

describe('opening a player’s Drive', () => {
  it('makes one of the two copies', async () => {
    google.folder.set(
      'local-kept.json',
      await inDrive({ ...NONE, seen: [room(1), room(2)] }),
    );
    const { keeping, copy, states } = await annasPage([2, 3]);
    copy.open(ANNA, opener);
    await copy.shut();
    assert.deepEqual(await roomsOf(keeping), [1, 2, 3]);
    assert.deepEqual(await roomsInDrive(google), [1, 2, 3]);
    assert.deepEqual(reported, []);
    assert.deepEqual(states, []);
  });

  it('writes nothing where Drive has it all', async () => {
    google.folder.set(
      'local-kept.json',
      await inDrive({ ...NONE, seen: [room(1)] }),
    );
    const { copy } = await annasPage([1]);
    copy.open(ANNA, opener);
    await copy.shut();
    assert.deepEqual(google.changes, []);
  });

  it('leaves a copy it cannot read as it is, saying Drive is behind', async () => {
    const newer = await pack({ ...NONE, rooms: [] });
    google.folder.set('local-kept.json', JSON.stringify({ kept: newer }));
    const { keeping, copy, states } = await annasPage([1]);
    copy.open(ANNA, opener);
    await assert.rejects(copy.leave());
    assert.deepEqual(google.changes, []);
    assert.ok(states.includes('late'));
    assert.deepEqual(await roomsOf(keeping), [1]);
  });

  it('writes nothing where the folder was emptied from another device', async () => {
    google.folder.clear();
    const { copy, states } = await annasPage([1]);
    copy.open(ANNA, opener);
    await assert.rejects(copy.leave());
    assert.equal(google.folder.size, 0);
    assert.deepEqual(states, ['shut']);
  });

  it('writes and takes nothing where the account began anew on another device', async () => {
    putKey(google, NEW_KEY);
    const anew = await inDrive({ ...NONE, seen: [room(9)] });
    google.folder.set('local-kept.json', anew);
    const { keeping, copy, states } = await annasPage([1]);
    copy.open(ANNA, opener);
    await toldOf(states, 1);
    await keeping.see([room(2)]);
    copy.hurry();
    mock.timers.tick(180_000);
    await turn();
    assert.deepEqual(google.changes, []);
    assert.equal(google.folder.get('local-kept.json'), anew);
    assert.deepEqual(await roomsOf(keeping), [1, 2]);
    assert.deepEqual(states, ['shut']);
  });

  it('writes nothing more once the account begins anew while the page is open', async () => {
    const { keeping, copy, states } = await annasPage([1]);
    copy.open(ANNA, opener);
    await toldOf(states, 1);
    putKey(google, NEW_KEY);
    google.folder.delete('local-kept.json');
    await keeping.see([room(2)]);
    copy.hurry();
    await toldOf(states, 2);
    assert.deepEqual(states, ['kept', 'shut']);
    assert.equal(google.folder.has('local-kept.json'), false);
  });
});

describe('writing what changes', () => {
  it('waits half a minute, or for the page to be hidden', async () => {
    const { keeping, copy, states } = await annasPage();
    copy.open(ANNA, opener);
    await toldOf(states, 1);
    await keeping.see([room(1)]);
    await turn();
    assert.deepEqual(await roomsInDrive(google), []);
    mock.timers.tick(29_999);
    await turn();
    assert.deepEqual(await roomsInDrive(google), []);
    mock.timers.tick(1);
    await toldOf(states, 2);
    assert.deepEqual(await roomsInDrive(google), [1]);
    await keeping.see([room(2)]);
    copy.hurry();
    await toldOf(states, 3);
    assert.deepEqual(await roomsInDrive(google), [1, 2]);
    copy.hurry();
    await turn();
    assert.equal(states.length, 3);
  });

  it('makes no second try half a minute after a hurried write', async () => {
    const { keeping, copy, states } = await annasPage();
    copy.open(ANNA, opener);
    await toldOf(states, 1);
    await keeping.see([room(1)]);
    copy.hurry();
    await toldOf(states, 2);
    google.isUp = false;
    mock.timers.tick(30_000);
    await copy.shut();
    await turn();
    assert.deepEqual(reported, []);
  });

  it('tries again minutes after Drive failed', async () => {
    const { copy, states } = await annasPage([1]);
    google.isUp = false;
    copy.open(ANNA, opener);
    await toldOf(states, 1);
    google.isUp = true;
    mock.timers.tick(30_000);
    await turn();
    assert.deepEqual(states, ['late']);
    mock.timers.tick(150_000);
    await toldOf(states, 2);
    assert.deepEqual(states, ['late', 'kept']);
    assert.deepEqual(await roomsInDrive(google), [1]);
  });

  it('merges in what another device wrote since', async () => {
    const { keeping, copy } = await annasPage([1]);
    copy.open(ANNA, opener);
    await copy.shut();
    google.folder.set(
      'local-kept.json',
      await inDrive({ ...NONE, seen: [room(1), room(7)] }),
    );
    await keeping.see([room(2)]);
    copy.open(ANNA, opener);
    await copy.shut();
    assert.deepEqual(await roomsInDrive(google), [1, 2, 7]);
    assert.deepEqual(await roomsOf(keeping), [1, 2, 7]);
  });
});

describe('signing out', () => {
  it('writes once more, then clears the browser of the player', async () => {
    const { keeping, copy } = await annasPage([1]);
    copy.open(ANNA, opener);
    await keeping.see([room(2)]);
    await copy.leave();
    assert.deepEqual(await roomsInDrive(google), [1, 2]);
    assert.deepEqual(await keeping.all(ANNA), NONE);
  });

  it('leaves them filed under the player where Drive did not take them', async () => {
    const { copy } = await annasPage([1]);
    google.isUp = false;
    copy.open(ANNA, opener);
    await assert.rejects(copy.leave(), /503/);
    assert.deepEqual(await roomsOf(await pageOf(null)), []);
    assert.deepEqual(await roomsOf(await pageOf(ANNA)), [1]);
  });

  it('leaves them where the player took the cube’s access back, which shuts it', async () => {
    const { keeping, copy, states } = await annasPage([1]);
    google.isHonoured = false;
    copy.open(ANNA, opener);
    await assert.rejects(copy.leave(), /no longer/);
    assert.deepEqual(states, ['shut']);
    assert.deepEqual(await roomsOf(keeping), [1]);
    await copy.leave();
  });
});
