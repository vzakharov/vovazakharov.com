import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createBuilds } from './builds';

/** Builds that end when told to, `shown` listing what they put in place in turn. */
function staged() {
  const shown: string[] = [];
  const begun: string[] = [];
  const ending = new Map<string, () => void>();
  const build = createBuilds<string>(async (target, key) => {
    begun.push(key);
    const { promise, resolve } = Promise.withResolvers<void>();
    ending.set(key, resolve);
    await promise;
    return () => {
      shown.push(target);
    };
  }, assert.ifError);
  return {
    shown,
    begun,
    ask: (room: string) => build(room, room),
    end: async ({ key, done }: ReturnType<typeof build>): Promise<void> => {
      ending.get(key)?.();
      await done;
    },
  };
}

describe('createBuilds', () => {
  it('never shows a build that ends after a later one is shown', async () => {
    const { shown, ask, end } = staged();
    const [far, near] = [ask('far'), ask('near')];
    await end(near);
    await end(far);
    assert.deepEqual(shown, ['near']);
  });

  it('shows a build that ends while a later one is under way', async () => {
    const { shown, ask, end } = staged();
    const [first, second] = [ask('first'), ask('second')];
    await end(first);
    assert.deepEqual(shown, ['first']);
    await end(second);
    assert.deepEqual(shown, ['first', 'second']);
  });

  it('builds a key once however often it is asked for running', () => {
    const { begun, ask } = staged();
    assert.equal(ask('room'), ask('room'));
    assert.deepEqual(begun, ['room']);
  });

  it('builds a key anew once another was asked for since', () => {
    const { begun, ask } = staged();
    for (const room of ['room', 'other', 'room']) ask(room);
    assert.deepEqual(begun, ['room', 'other', 'room']);
  });

  it('tells of a failed build once, and fails whoever waits for it', async () => {
    const told: unknown[] = [];
    const failure = new Error('no such room');
    const build = createBuilds<string>(
      async () => {
        await Promise.resolve();
        throw failure;
      },
      (error) => {
        told.push(error);
      },
    );
    build('room', 'room');
    await assert.rejects(build('room', 'room').done, failure);
    assert.deepEqual(told, [failure]);
  });
});
