import assert from 'node:assert/strict';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { beforeEach, describe, it } from 'node:test';

import { keepScripts, KEPT_MS } from './keep-scripts.ts';

// test-reads: none -- only a temporary directory

describe('keepScripts', () => {
  let out = '';
  let kept = '';
  const at = (file: string) => path.join(out, '_next/static', file);

  beforeEach(() => {
    const root = mkdtempSync(path.join(tmpdir(), 'keep-scripts-'));
    out = path.join(root, 'out');
    kept = path.join(root, 'kept');
  });

  /** A deploy at `now` of a build holding `files` alone. */
  const deployed = (now: number, files: Record<string, string>) => {
    rmSync(out, { recursive: true, force: true });
    for (const [file, text] of Object.entries(files)) {
      mkdirSync(path.dirname(at(file)), { recursive: true });
      writeFileSync(at(file), text);
    }
    return keepScripts(out, kept, now);
  };

  it('adds nothing the first time', () => {
    assert.deepEqual(deployed(0, { 'chunks/a.js': 'a' }), {
      files: 0,
      bytes: 0,
    });
  });

  it('serves what the build before made and this one did not', () => {
    deployed(0, { 'chunks/a.js': 'old' });
    assert.deepEqual(deployed(1, { 'chunks/b.js': 'b' }), {
      files: 1,
      bytes: 3,
    });
    assert.equal(readFileSync(at('chunks/a.js'), 'utf8'), 'old');
  });

  it("leaves the build's own file as it is", () => {
    deployed(0, { 'chunks/a.js': 'old' });
    assert.equal(deployed(1, { 'chunks/a.js': 'new' }).files, 0);
    assert.equal(readFileSync(at('chunks/a.js'), 'utf8'), 'new');
  });

  it('counts from the first build without a file, however long it was served', () => {
    deployed(0, { 'chunks/a.js': 'a' });
    const replacedAt = 10 * KEPT_MS;
    deployed(replacedAt, { 'chunks/b.js': 'b' });
    assert.ok(existsSync(at('chunks/a.js')));
    deployed(replacedAt + KEPT_MS, { 'chunks/b.js': 'b' });
    assert.ok(existsSync(at('chunks/a.js')));
    deployed(replacedAt + KEPT_MS + 1, { 'chunks/b.js': 'b' });
    assert.ok(!existsSync(at('chunks/a.js')));
    assert.ok(!existsSync(path.join(kept, 'static/chunks/a.js')));
  });

  it('starts over for a file a later build makes again', () => {
    deployed(0, { 'a.js': 'a' });
    deployed(1, { 'b.js': 'b' });
    deployed(KEPT_MS, { 'a.js': 'a' });
    deployed(2 * KEPT_MS, { 'b.js': 'b' });
    assert.ok(existsSync(at('a.js')));
  });

  it('refuses a directory no build was written to', () => {
    assert.throws(() => keepScripts(out, kept, 0), /holds no build/);
  });
});
