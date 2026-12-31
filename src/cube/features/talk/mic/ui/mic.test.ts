import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';

import { openMic } from './mic';

/** A worker whose scripts never load, and whose page is told so as a browser tells it. */
class Unloaded extends EventTarget {
  static last: Unloaded | null = null;

  constructor() {
    super();
    Unloaded.last = this;
  }

  readonly postMessage = (): void => undefined;
  readonly terminate = (): void => undefined;

  readonly fail = (): void => {
    this.dispatchEvent(new Event('error'));
  };
}

const nothing = (): void => undefined;

let reported: unknown[];
let troubles: string[];

const opened = () =>
  openMic({
    onSaid: nothing,
    onOpen: nothing,
    onTrouble: (trouble) => {
      troubles.push(trouble);
    },
  });

beforeEach(() => {
  reported = [];
  troubles = [];
  Object.assign(globalThis, {
    Worker: Unloaded,
    reportError: (error: unknown) => reported.push(error),
  });
});

describe('a microphone whose writer cannot load', () => {
  it('is said to be missing, and the failure reported', () => {
    opened();
    Unloaded.last?.fail();
    assert.deepEqual(troubles, ['missing']);
    assert.match(String(reported[0]), /could not be loaded/u);
  });

  it('says nothing once it is disposed of, which cuts the loading short', () => {
    opened().dispose();
    Unloaded.last?.fail();
    assert.deepEqual([troubles, reported], [[], []]);
  });
});
