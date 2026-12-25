import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Drawing, Sheet } from '@/cube/shared/backend-protocol';
import { sheetKey } from '@/cube/entities/world';

import { openJottings } from './jottings';
import { pilesOf, sheetOnTop, sheetToPin } from './piles';

const DRAWN: Drawing = [
  { kind: 'ballpoint', ink: 0x1f_29_6f, points: [10, 20, 30, 40] },
  { kind: 'crayon', ink: 0xb0_28_30, points: [700, 1000] },
];
const DOT: Drawing = [{ kind: 'marker', ink: 0, points: [1, 1] }];

const sheet = (beat: number): Sheet => ({ room: '3/12/7', beat });
const [A, B, C, D] = [sheet(1), sheet(2), sheet(3), sheet(4)];

/** What a browser keeps `entries` in, refusing any more once it `isFull`. */
function storageOf(entries: Record<string, string> = {}) {
  const held = new Map(Object.entries(entries));
  const storage = {
    held,
    isFull: false,
    get length() {
      return held.size;
    },
    key: (i: number) => [...held.keys()][i] ?? null,
    getItem: (key: string) => held.get(key) ?? null,
    setItem: (key: string, text: string) => {
      if (storage.isFull) throw new Error('Quota exceeded');
      held.set(key, text);
    },
    removeItem: (key: string) => {
      held.delete(key);
    },
  };
  return storage;
}

/** `openJottings` for a page `player` plays on. */
const openFor = (
  storage: Parameters<typeof openJottings>[0],
  player: string | null = 'me',
) => openJottings(storage, () => player);

const refusing = (): never => {
  throw new Error('Access is denied');
};

/** What a page that opens on `storage` has on `own`. */
const onNext = (
  storage: ReturnType<typeof storageOf>,
  own: Sheet,
): Drawing | undefined =>
  openFor(() => storage)
    .jotted()
    .drawn.get(sheetKey(own));

describe('what is drawn on sheets', () => {
  it('stays on each of them for the next visit', () => {
    const storage = storageOf({ 'cube.map': 'on' });
    const { draw } = openFor(() => storage);
    draw(sheetKey(A), DRAWN);
    draw(sheetKey(B), DOT);
    assert.deepEqual(onNext(storage, A), DRAWN);
    assert.deepEqual(onNext(storage, B), DOT);
    assert.equal(onNext(storage, C), undefined);
    draw(sheetKey(A), []);
    assert.equal(onNext(storage, A), undefined);
    assert.deepEqual(onNext(storage, B), DOT);
    assert.equal(storage.held.size, 2);
  });

  it('is one value until it changes, which the page hears of', () => {
    const { jotted, draw, onChange } = openFor(() => storageOf());
    let heard = 0;
    const stop = onChange(() => {
      heard += 1;
    });
    const before = jotted();
    assert.equal(jotted(), before);
    draw(sheetKey(A), DRAWN);
    assert.notEqual(jotted(), before);
    draw(sheetKey(B), DOT);
    assert.equal(jotted().drawn.get(sheetKey(A)), DRAWN);
    stop();
    draw(sheetKey(B), []);
    assert.equal(heard, 2);
  });

  it('holds until the page closes in a browser that keeps nothing, or no more', () => {
    const full = storageOf();
    full.isFull = true;
    const unsigned = storageOf();
    for (const { jotted, draw } of [
      openFor(refusing),
      openFor(() => full),
      openFor(() => unsigned, null),
    ]) {
      draw(sheetKey(A), DRAWN);
      assert.deepEqual(jotted().drawn.get(sheetKey(A)), DRAWN);
    }
    assert.equal(unsigned.held.size, 0);
  });

  it('goes with the player who is deleted, and with nobody else', () => {
    const storage = storageOf({ 'cube.map': 'on' });
    openFor(() => storage, 'another').draw(sheetKey(C), DOT);
    const { jotted, draw, raise, forget } = openFor(() => storage);
    draw(sheetKey(A), DRAWN);
    draw(sheetKey(B), DOT);
    raise(A, [A, B]);
    forget('me');
    assert.deepEqual([...jotted().drawn], [[sheetKey(C), DOT]]);
    assert.equal(jotted().raised, null);
    assert.deepEqual(
      [...storage.held.keys()],
      ['cube.map', `cube.jotted/another/${sheetKey(C)}`],
    );
  });

  it('is nothing where what is kept is no drawing', () => {
    for (const text of [
      '',
      '{',
      'null',
      '[]',
      '[{"kind":"ballpoint","ink":0,"points":[10]}]',
      '[{"kind":"ballpoint","ink":0,"points":[701,0]}]',
      '[{"kind":"quill","ink":0,"points":[1,2]}]',
    ]) {
      const storage = storageOf({ [`cube.jotted/me/${sheetKey(A)}`]: text });
      assert.equal(onNext(storage, A), undefined, text);
    }
  });
});

/** A page whose player has drawn on `B` and `D`. */
function page() {
  const jottings = openFor(() => storageOf());
  jottings.draw(sheetKey(B), DRAWN);
  jottings.draw(sheetKey(D), DOT);
  return jottings;
}

describe('a player’s sheets', () => {
  it('are one pile of the blank ones after each that is drawn on', () => {
    assert.deepEqual(pilesOf([A, B, C, D], page().jotted()), [
      { top: B, sheets: 1, drawing: DRAWN },
      { top: D, sheets: 1, drawing: DOT },
      { top: C, sheets: 2, drawing: [] },
    ]);
    assert.deepEqual(pilesOf([B], page().jotted()), [
      { top: B, sheets: 1, drawing: DRAWN },
    ]);
    assert.deepEqual(pilesOf([], page().jotted()), []);
  });

  it('have the one that was out last on top, until a newer comes', () => {
    const { jotted, raise } = page();
    assert.equal(sheetOnTop([], jotted()), null);
    assert.equal(sheetOnTop([A, B, C], jotted()), C);
    raise(A, [A, B, C]);
    assert.equal(sheetOnTop([A, B, C], jotted()), A);
    assert.equal(pilesOf([A, B, C], jotted()).at(-1)?.top, A);
    raise(A, [A, B, C, D]);
    assert.equal(pilesOf([A, B, C, D], jotted()).at(-1)?.top, A);
    raise(A, [A, B, C]);
    // Pinned, it is gone; and a fourth is found.
    assert.equal(sheetOnTop([B, C], jotted()), C);
    assert.equal(sheetOnTop([A, B, C, D], jotted()), D);
  });

  it('have one that is drawn on out to be pinned, if any is', () => {
    const { jotted, draw } = page();
    assert.equal(sheetToPin([A, B, C], jotted()), B);
    assert.equal(sheetToPin([B, D], jotted()), D);
    draw(sheetKey(B), []);
    assert.equal(sheetToPin([A, B, C], jotted()), C);
    assert.equal(sheetToPin([], jotted()), null);
  });
});
