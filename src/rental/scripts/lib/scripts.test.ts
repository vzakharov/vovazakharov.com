import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { it } from 'node:test';
import { z } from 'zod';

import {
  argsSchema,
  buildOf,
  commandOf,
  SCRIPTS,
  scriptSchema,
} from './scripts.ts';

import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';

// test-reads: package.json

it('lends a card only to scripts the package has', () => {
  const { scripts } = z
    .object({ scripts: z.record(z.string(), z.string()) })
    .parse(
      JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8')),
    );
  assert.deepEqual(
    Object.keys(SCRIPTS).filter((name) => !(name in scripts)),
    [],
  );
});

it('refuses a script that is not listed', () => {
  for (const name of ['build', 'toString', '', '-r'])
    assert.equal(scriptSchema.safeParse(name).success, false);
});

it('takes arguments as a list of strings and nothing else', () => {
  assert.deepEqual(argsSchema.parse('["--against","a b; c"]'), [
    '--against',
    'a b; c',
  ]);
  for (const text of ['', '{}', '[1]', '--against'])
    assert.equal(argsSchema.safeParse(text).success, false);
});

it('builds an export first and tells its script not to', () => {
  assert.equal(buildOf('play:mushrooms'), 'vova');
  assert.equal(buildOf('time:cube'), undefined);
  assert.deepEqual(commandOf('play:mushrooms', ['--screens', 'tablet']), [
    'run',
    'play:mushrooms',
    '--no-build',
    '--screens',
    'tablet',
  ]);
});
