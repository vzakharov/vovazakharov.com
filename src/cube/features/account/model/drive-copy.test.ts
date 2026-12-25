import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { z } from 'zod';

import { pack, unpack } from '@/cube/shared/console';
import { type Kept, KEPT_COPY } from '@/cube/shared/keeping';
import {
  ANNA,
  freshBrowser,
  pageOf,
  room,
  roomsOf,
} from '@/cube/shared/keeping/index.test-only';

import { driveCopy, type DriveState } from './drive-copy';
import { type FakeGoogle, fakeGoogle, REFRESH } from './google.test-kit';

const NONE: Kept = { seen: [], switches: [] };

/** The rooms the Drive copy has, by how far along they are. */
async function roomsInDrive({ folder }: FakeGoogle): Promise<number[]> {
  const text = folder.get('preview-kept.json');
  if (text === undefined) return [];
  const { kept } = z.object({ kept: z.string() }).parse(JSON.parse(text));
  const { seen } = KEPT_COPY.parse(await unpack(kept));
  return seen.map(({ x }) => Number(x)).toSorted((a, b) => a - b);
}

const inDrive = async (kept: Kept): Promise<string> =>
  JSON.stringify({ kept: await pack(kept) });

/** Anna's page with her Drive open to it, in a browser of its own. */
async function annasPage(rooms: readonly number[] = []) {
  const keeping = await pageOf(ANNA);
  await keeping.see(rooms.map((x) => room(x)));
  const states: DriveState[] = [];
  const copy = driveCopy(keeping, (state) => {
    states.push(state);
  });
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
let reported: unknown[];

beforeEach(() => {
  mock.timers.enable({ apis: ['setTimeout'] });
  freshBrowser();
  google = fakeGoogle();
  google.folder.set(
    'preview-cube.json',
    JSON.stringify({ key: 'k'.repeat(43) }),
  );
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
      'preview-kept.json',
      await inDrive({ ...NONE, seen: [room(1), room(2)] }),
    );
    const { keeping, copy, states } = await annasPage([2, 3]);
    copy.open(ANNA, REFRESH);
    await copy.shut();
    assert.deepEqual(await roomsOf(keeping), [1, 2, 3]);
    assert.deepEqual(await roomsInDrive(google), [1, 2, 3]);
    assert.deepEqual(reported, []);
    assert.deepEqual(states, []);
  });

  it('writes nothing where Drive has it all', async () => {
    google.folder.set(
      'preview-kept.json',
      await inDrive({ ...NONE, seen: [room(1)] }),
    );
    const { copy } = await annasPage([1]);
    copy.open(ANNA, REFRESH);
    await copy.shut();
    assert.deepEqual(google.changes, []);
  });

  it('leaves a copy it cannot read as it is, saying Drive is behind', async () => {
    const newer = await pack({ ...NONE, rooms: [] });
    google.folder.set('preview-kept.json', JSON.stringify({ kept: newer }));
    const { keeping, copy, states } = await annasPage([1]);
    copy.open(ANNA, REFRESH);
    await assert.rejects(copy.leave());
    assert.deepEqual(google.changes, []);
    assert.ok(states.includes('late'));
    assert.deepEqual(await roomsOf(keeping), [1]);
  });

  it('writes nothing where the folder was emptied from another device', async () => {
    google.folder.clear();
    const { copy, states } = await annasPage([1]);
    copy.open(ANNA, REFRESH);
    await assert.rejects(copy.leave());
    assert.equal(google.folder.size, 0);
    assert.deepEqual(states, ['shut']);
  });
});

describe('writing what changes', () => {
  it('waits half a minute, or for the page to be hidden', async () => {
    const { keeping, copy, states } = await annasPage();
    copy.open(ANNA, REFRESH);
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

  it('tries again minutes after Drive failed', async () => {
    const { copy, states } = await annasPage([1]);
    google.isUp = false;
    copy.open(ANNA, REFRESH);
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
    copy.open(ANNA, REFRESH);
    await copy.shut();
    google.folder.set(
      'preview-kept.json',
      await inDrive({ ...NONE, seen: [room(1), room(7)] }),
    );
    await keeping.see([room(2)]);
    copy.open(ANNA, REFRESH);
    await copy.shut();
    assert.deepEqual(await roomsInDrive(google), [1, 2, 7]);
    assert.deepEqual(await roomsOf(keeping), [1, 2, 7]);
  });
});

describe('signing out', () => {
  it('writes once more, then clears the browser of the player', async () => {
    const { keeping, copy } = await annasPage([1]);
    copy.open(ANNA, REFRESH);
    await keeping.see([room(2)]);
    await copy.leave();
    assert.deepEqual(await roomsInDrive(google), [1, 2]);
    assert.deepEqual(await keeping.all(ANNA), NONE);
  });

  it('leaves them filed under the player where Drive did not take them', async () => {
    const { copy } = await annasPage([1]);
    google.isUp = false;
    copy.open(ANNA, REFRESH);
    await assert.rejects(copy.leave(), /503/);
    assert.deepEqual(await roomsOf(await pageOf(null)), []);
    assert.deepEqual(await roomsOf(await pageOf(ANNA)), [1]);
  });

  it('leaves them where the player took the cube’s access back, which shuts it', async () => {
    const { keeping, copy, states } = await annasPage([1]);
    google.isHonoured = false;
    copy.open(ANNA, REFRESH);
    await assert.rejects(copy.leave(), /no longer/);
    assert.deepEqual(states, ['shut']);
    assert.deepEqual(await roomsOf(keeping), [1]);
    await copy.leave();
  });
});
