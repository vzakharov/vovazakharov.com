import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { describe, it } from 'node:test';

import { openedByTest } from './opened-files.ts';

/** What the log shows each of `/r/a.test.ts` and `/r/b.test.ts` opened. */
async function opened(log: string): Promise<Record<string, string[]>> {
  const byTest = await openedByTest(
    Readable.from(log.trim().split('\n')),
    new Set(['/r/a.test.ts', '/r/b.test.ts']),
  );
  return Object.fromEntries(
    [...byTest].map(([test, files]) => [test, [...files]]),
  );
}

describe('openedByTest', () => {
  it('gives each test what its own process opened, and the runner’s to none', async () => {
    assert.deepEqual(
      await opened(`
10 openat(AT_FDCWD</r>, "package.json", O_RDONLY|O_CLOEXEC) = 3</r/package.json>
10 clone(child_stack=NULL, flags=CLONE_CHILD_SETTID|SIGCHLD, child_tidptr=0x7f) = 20
10 clone(child_stack=NULL, flags=CLONE_CHILD_SETTID|SIGCHLD, child_tidptr=0x7f) = 30
20 openat(AT_FDCWD</r>, "/r/a.test.ts", O_RDONLY|O_CLOEXEC) = 23</r/a.test.ts>
30 openat(AT_FDCWD</r>, "/r/b.test.ts", O_RDONLY|O_CLOEXEC) = 23</r/b.test.ts>
20 openat(AT_FDCWD</r>, "data.json", O_RDONLY|O_CLOEXEC) = 24</r/data.json>
`),
      {
        '/r/a.test.ts': ['/r/a.test.ts', '/r/data.json'],
        '/r/b.test.ts': ['/r/b.test.ts'],
      },
    );
  });

  it('counts what a thread and a process’s own processes opened', async () => {
    assert.deepEqual(
      await opened(`
10 clone(flags=SIGCHLD) = 20
20 openat(AT_FDCWD</r>, "a.test.ts", O_RDONLY) = 3</r/a.test.ts>
20 clone3({flags=CLONE_VM|CLONE_THREAD, stack_size=0x7ffe00} => {parent_tid=[21]}, 88) = 21
21 openat(AT_FDCWD</r>, "by-thread", O_RDONLY) = 4</r/by-thread>
21 vfork() = 22
22 fork() = 23
23 open("by-grandchild", O_RDONLY) = 3</r/by-grandchild>
`),
      { '/r/a.test.ts': ['/r/a.test.ts', '/r/by-thread', '/r/by-grandchild'] },
    );
  });

  it('reads a call another process interrupted, and one logged before its process’s start', async () => {
    assert.deepEqual(
      await opened(`
10 clone(child_stack=NULL, flags=SIGCHLD <unfinished ...>
20 openat(AT_FDCWD</r>, "a.test.ts", O_RDONLY <unfinished ...>
10 <... clone resumed>, child_tidptr=0x7f) = 20
20 <... openat resumed>) = 3</r/a.test.ts>
`),
      { '/r/a.test.ts': ['/r/a.test.ts'] },
    );
  });

  it('takes the test a process opens first, not one it reads as data', async () => {
    assert.deepEqual(
      Object.keys(
        await opened(`
10 clone(flags=SIGCHLD) = 20
20 openat(AT_FDCWD</r>, "b.test.ts", O_RDONLY) = 3</r/b.test.ts>
20 openat(AT_FDCWD</r>, "a.test.ts", O_RDONLY) = 4</r/a.test.ts>
`),
      ),
      ['/r/b.test.ts'],
    );
  });

  it('passes over a failed call, and leaves out a test it saw nothing of', async () => {
    assert.deepEqual(
      await opened(`
10 clone(flags=SIGCHLD) = 20
20 openat(AT_FDCWD</r>, "a.test.ts", O_RDONLY) = -1 ENOENT (No such file or directory)
`),
      {},
    );
  });
});
