import assert from 'node:assert/strict';
import { beforeEach, describe, it, mock } from 'node:test';

import { answer, openKept } from '@/scene/shared/lib/indexed-db';

import { mergeKept } from './database';
import {
  ANNA,
  BORIS,
  freshBrowser,
  keptBefore,
  pageOf,
  room,
  roomsOf,
} from './fake-browser';
import { openKeeping } from './keeping';
import { type Kept, newTo, NOTHING_KEPT, taking } from './sections';

beforeEach(() => {
  freshBrowser();
});

describe('filing by player', () => {
  it('keeps what a player saw for their next visit', async () => {
    const page = await pageOf(ANNA);
    await page.see([room(1), room(2)]);
    assert.deepEqual(await roomsOf(await pageOf(ANNA)), [1, 2]);
  });

  it('shows one player nothing of another’s, or of nobody’s', async () => {
    await (await pageOf(null)).see([room(3)]);
    await (await pageOf(ANNA)).see([room(1)]);
    assert.deepEqual(await roomsOf(await pageOf(BORIS)), []);
    assert.deepEqual(await roomsOf(await pageOf(null)), [3]);
  });

  it('gives nobody’s to the first to sign in, and leaves it empty', async () => {
    const page = await pageOf(null);
    await page.see([room(1)]);
    page.set('map', true);
    await page.belongTo(ANNA);
    await page.see([room(2)]);
    assert.deepEqual(await roomsOf(page), [1, 2]);
    assert.equal(page.isOn('map'), true);
    const next = await pageOf(null);
    assert.deepEqual(await roomsOf(next), []);
    assert.equal(next.isOn('map'), null);
    await next.belongTo(BORIS);
    assert.deepEqual(await roomsOf(next), []);
  });

  it('files under the player what was seen as they signed in', async () => {
    const page = await pageOf(null);
    const seeing = page.see([room(1)]);
    await Promise.all([page.belongTo(ANNA), seeing]);
    assert.deepEqual(await roomsOf(await pageOf(null)), []);
    assert.deepEqual(await roomsOf(await pageOf(ANNA)), [1]);
  });

  it('tells the page when its player leaves, and when more is known of them', async () => {
    const page = await pageOf(ANNA);
    page.set('run', true);
    page.hear('Foc Muqwib', false);
    const told: string[] = [];
    page.subscribe((event) => {
      told.push(event);
    });
    await page.belongTo(null);
    assert.equal(page.isOn('run'), null);
    assert.ok(page.hears('Foc Muqwib'));
    assert.deepEqual(told.slice(0, 2), ['left', 'joined']);
  });

  it('keeps nothing once finished', async () => {
    const page = await pageOf(ANNA);
    page.finish();
    await page.see([room(1)]);
    assert.deepEqual(await roomsOf(page), []);
  });

  it('plays on in a browser that keeps nothing', async () => {
    Object.assign(globalThis, { indexedDB: undefined });
    const page = await pageOf(ANNA);
    assert.equal(await page.keeps(), false);
    await page.see([room(1)]);
    page.set('map', true);
    assert.deepEqual(await roomsOf(page), []);
    assert.equal(page.isOn('map'), true);
    assert.equal(await page.all(ANNA), null);
  });
});

describe('merging another copy in', () => {
  it('unites two maps, and takes the later of two settings', async () => {
    mock.timers.enable({ apis: ['Date'], now: 1000 });
    const page = await pageOf(ANNA);
    await page.see([room(1)]);
    page.set('map', false);
    page.set('run', false);
    mock.timers.reset();
    const merged = await mergeKept(ANNA, {
      ...NOTHING_KEPT,
      seen: [room(1), room(2)],
      switches: [
        { name: 'map', on: true, at: 999 },
        { name: 'run', on: true, at: 1001 },
      ],
    });
    assert.ok(merged !== null);
    assert.deepEqual(merged.held.seen, [room(1)]);
    assert.deepEqual(merged.gained.seen, [room(2)]);
    page.gain(ANNA, merged.gained);
    assert.deepEqual(await roomsOf(page), [1, 2]);
    assert.equal(page.isOn('map'), false);
    assert.equal(page.isOn('run'), true);
  });

  it('takes the later word on whose voice is on', async () => {
    mock.timers.enable({ apis: ['Date'], now: 1000 });
    const page = await pageOf(ANNA);
    page.hear('Foc Muqwib', true);
    page.hear('Lor Tadwen', true);
    mock.timers.reset();
    const merged = await mergeKept(ANNA, {
      ...NOTHING_KEPT,
      voices: [
        { player: 'Foc Muqwib', on: false, at: 999 },
        { player: 'Lor Tadwen', on: false, at: 1001 },
        { player: 'Hib Zesnar', on: false, at: 5 },
      ],
    });
    assert.ok(merged !== null);
    page.gain(ANNA, merged.gained);
    for (const one of [page, await pageOf(ANNA)]) {
      assert.ok(one.hears('Foc Muqwib'));
      assert.ok(!one.hears('Lor Tadwen') && !one.hears('Hib Zesnar'));
    }
  });

  it('has every voice on until the player turns it off, and off for good then', async () => {
    const page = await pageOf(ANNA);
    page.hear('Czupqob', false);
    await page.see([room(1)]);
    for (const one of [page, await pageOf(ANNA)]) {
      assert.ok(one.hears('Foc Muqwib') && !one.hears('Czupqob'));
    }
  });

  it('turns all voices off by one switch, and has them back as they were', async () => {
    const page = await pageOf(ANNA);
    page.hear('Czupqob', false);
    page.set('voices', false);
    assert.ok(!page.hears('Foc Muqwib') && !page.hears('Czupqob'));
    page.set('voices', true);
    assert.ok(page.hears('Foc Muqwib') && !page.hears('Czupqob'));
  });

  it('has no voice on until it is read whom the player has off', async () => {
    (await pageOf(ANNA)).hear('Czupqob', false);
    const page = openKeeping((error) => {
      throw error;
    });
    assert.ok(!page.hears('Czupqob'));
    const reading = page.belongTo(ANNA);
    assert.ok(!page.hears('Czupqob') && !page.hears('Foc Muqwib'));
    await reading;
    assert.ok(!page.hears('Czupqob') && page.hears('Foc Muqwib'));
  });

  it('takes a later return to the default over an earlier setting, and not an older one', async () => {
    mock.timers.enable({ apis: ['Date'], now: 1000 });
    const page = await pageOf(ANNA);
    page.set('map', true);
    page.set('run', true);
    mock.timers.reset();
    const merged = await mergeKept(ANNA, {
      ...NOTHING_KEPT,
      switches: [
        { name: 'map', on: null, at: 1001 },
        { name: 'run', on: null, at: 999 },
      ],
    });
    assert.ok(merged !== null);
    page.gain(ANNA, merged.gained);
    assert.equal(page.isOn('map'), null);
    assert.equal(page.isOn('run'), true);
    const next = await pageOf(ANNA);
    assert.equal(next.isOn('map'), null);
    next.set('run', null);
    assert.equal(next.isOn('run'), null);
  });

  it('leaves each thing once in a copy that takes what is new to it', () => {
    const kept: Kept = {
      seen: [room(1)],
      switches: [
        { name: 'map', on: true, at: 1 },
        { name: 'run', on: true, at: 5 },
      ],
      voices: [{ player: 'Foc Muqwib', on: true, at: 1 }],
    };
    const other: Kept = {
      seen: [room(1), room(2)],
      switches: [
        { name: 'map', on: false, at: 2 },
        { name: 'run', on: false, at: 4 },
      ],
      voices: [{ player: 'Foc Muqwib', on: false, at: 2 }],
    };
    assert.deepEqual(taking(kept, newTo(kept, other)), {
      seen: [room(1), room(2)],
      switches: [
        { name: 'run', on: true, at: 5 },
        { name: 'map', on: false, at: 2 },
      ],
      voices: [{ player: 'Foc Muqwib', on: false, at: 2 }],
    });
  });

  it('drops what it is given, but what was set again since', async () => {
    const page = await pageOf(ANNA);
    await page.see([room(1)]);
    page.set('map', true);
    page.hear('Foc Muqwib', true);
    page.hear('Lor Tadwen', true);
    const kept = await page.all(ANNA);
    assert.ok(kept !== null);
    await page.see([room(2)]);
    await page.drop(ANNA, {
      ...kept,
      switches: [{ name: 'map', on: true, at: 1 }],
      voices: kept.voices.map((row) =>
        row.player === 'Foc Muqwib' ? { ...row, at: 1 } : row,
      ),
    });
    const left = await page.all(ANNA);
    assert.deepEqual(left?.seen, [room(2)]);
    assert.equal(left.switches.length, 1);
    assert.deepEqual(
      left.voices.map(({ player }) => player),
      ['Foc Muqwib'],
    );
  });
});

describe('a browser that filed by player before voices were kept', () => {
  it('has all it had, and keeps them from now on', async () => {
    const old = await openKept('cube-kept', (opened) => {
      opened.createObjectStore('seen', {
        keyPath: ['owner', 'world', 'n', 'x', 'y', 'what'],
      });
      opened.createObjectStore('switches', { keyPath: ['owner', 'name'] });
    });
    assert.ok(old !== undefined);
    const store = old.transaction('seen', 'readwrite').objectStore('seen');
    await answer(store.put({ owner: ANNA, ...room(1) }));
    old.close();
    const page = await pageOf(ANNA);
    page.hear('Foc Muqwib', false);
    await page.see([room(2)]);
    const next = await pageOf(ANNA);
    assert.deepEqual(await roomsOf(next), [1, 2]);
    assert.ok(!next.hears('Foc Muqwib'));
  });
});

describe('what a browser kept before it filed by player', () => {
  const words = { 'cube.map': 'on', 'cube.runsUnheld': 'walk' };

  it('becomes the signed-in player’s, once', async () => {
    const storage = freshBrowser(words);
    await keptBefore([room(1), room(2)]);
    const page = await pageOf(ANNA);
    assert.deepEqual(await roomsOf(page), [1, 2]);
    assert.equal(page.isOn('map'), true);
    assert.equal(page.isOn('run'), false);
    assert.equal(storage.held.size, 0);
    const names = (await indexedDB.databases()).map(({ name }) => name);
    assert.deepEqual(names, ['cube-kept']);
    assert.deepEqual(await roomsOf(await pageOf(BORIS)), []);
  });

  it('becomes nobody’s signed out, and so whoever’s signs in', async () => {
    await keptBefore([room(1)]);
    const page = await pageOf(null);
    assert.deepEqual(await roomsOf(page), [1]);
    await page.belongTo(ANNA);
    assert.deepEqual(await roomsOf(await pageOf(ANNA)), [1]);
    assert.deepEqual(await roomsOf(await pageOf(null)), []);
  });

  it('stays where it is while it cannot be read, the page going on', async () => {
    await keptBefore([{ ...room(1), x: 'nowhere' }]);
    const errors: unknown[] = [];
    const page = openKeeping((error) => {
      errors.push(error);
    });
    await page.belongTo(ANNA);
    assert.equal(errors.length, 1);
    await page.see([room(2)]);
    assert.deepEqual(await roomsOf(page), [2]);
    const names = (await indexedDB.databases()).map(({ name }) => name);
    assert.ok(names.includes('cube-map'));
  });
});
