/**
 * What a run says of the files its tests opened. A script stands in for strace
 * and writes the log each case gives it: these tests run under the real one,
 * which no second can join.
 */

import assert from 'node:assert/strict';
import { chmodSync } from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

import { executed, named, repo, run } from './test-selection.test-kit.ts';

/** Writes the log beside it, its paths under the working directory, and runs the command. */
const STAND_IN = `#!/bin/bash
while [ "$1" != -- ] && [ "$1" != true ]; do
  if [ "$1" = -o ]; then log=$2; fi
  shift
done
if [ "$1" = true ]; then exit; fi
shift
sed "s|ROOT|$PWD|g" "$(dirname "$0")/log" > "$log"
exec "$@"
`;
const REFUSED = `#!/bin/bash
echo 'strace: attach: ptrace(PTRACE_SEIZE, 1): Operation not permitted' >&2
exit 1
`;

const READING = 'lib/a.test.ts';

/** The log of a run of `READING` alone that opened `files` besides. */
const logOf = (...files: string[]): string =>
  [
    '10 clone(flags=SIGCHLD) = 20',
    ...[READING, ...files].map(
      (file) => `20 openat(AT_FDCWD<ROOT>, "x", O_RDONLY) = 3<ROOT/${file}>`,
    ),
    '',
  ].join('\n');

type Watched = {
  strace?: string;
  log?: string;
  env?: Record<string, string>;
};

/** The run of `READING`, `head` at its top, with `strace` and its `log` as given. */
async function watched(
  head: string,
  { strace = STAND_IN, log = '', env = {} }: Watched,
) {
  const dir = repo(
    {
      '.gitignore': 'node_modules\nbin\n',
      'package.json': '{}',
      'tsconfig.json': '{}',
      'data/one.csv': '1',
      'lib/a.ts': 'export const a = 1;\n',
    },
    {
      [READING]: `import './a';\n${head}\n${named('a')}`,
      'bin/strace': strace,
      'bin/log': log,
    },
  );
  chmodSync(path.join(dir, 'bin/strace'), 0o755);
  return run(dir, 'scripts/test-changed.sh', [], {
    PATH: `${path.join(dir, 'bin')}:${process.env['PATH'] ?? ''}`,
    ...env,
  });
}

const DECLARES = '// test-reads: none -- so it says';

describe('test-opens', { concurrency: true }, () => {
  it('fails a passing run whose test opened a file it does not name', async () => {
    const ran = await watched(DECLARES, { log: logOf('data/one.csv') });
    assert.deepEqual(executed(ran), ['a']);
    assert.equal(ran.status, 1);
    assert.match(ran.stderr, /lib\/a\.test\.ts opens data\/one\.csv/);
  });

  it('holds a test that seems to read nothing to it as well', async () => {
    const ran = await watched('', { log: logOf('data/one.csv') });
    assert.equal(ran.status, 1);
  });

  it('passes what the test imports or names, what git ignores and what runs every test', async () => {
    const ran = await watched('// test-reads: data/*.csv', {
      log: logOf(
        'lib/a.ts',
        'data/one.csv',
        'node_modules/tsx/package.json',
        'package.json',
        'tsconfig.json',
      ),
    });
    assert.equal(ran.status, 0, ran.stderr);
    assert.match(ran.stderr, /strace saw what 1 of 1 test files opened/);
  });

  it('leaves alone a test that runs on every branch', async () => {
    const ran = await watched("import 'node:fs';", {
      log: logOf('data/one.csv'),
    });
    assert.equal(ran.status, 0, ran.stderr);
  });

  it('warns, and runs the tests, where strace cannot', async () => {
    const ran = await watched(DECLARES, { strace: REFUSED });
    assert.equal(ran.status, 0, ran.stderr);
    assert.deepEqual(executed(ran), ['a']);
    assert.match(ran.stderr, /strace cannot run here/);
  });

  it('warns when the log shows nothing of a test', async () => {
    const ran = await watched(DECLARES, { log: 'what is this\n' });
    assert.equal(ran.status, 0, ran.stderr);
    assert.match(ran.stderr, /shows nothing of 1 of 1 test files/);
  });

  it('titles its warnings on a GitHub run, as vet prints no others', async () => {
    const env = { GITHUB_ACTIONS: 'true' };
    for (const ran of await Promise.all([
      watched(DECLARES, { strace: REFUSED, env }),
      watched(DECLARES, { log: 'what is this\n', env }),
    ])) {
      assert.match(
        ran.stderr,
        /^::warning title=Test reads unchecked::strace/m,
      );
    }
  });
});
