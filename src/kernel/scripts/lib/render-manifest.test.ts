import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';

// test-reads: none -- only a temporary directory

// A script's site is resolved as its modules load, so it is named before they do.
process.env.NEXT_PUBLIC_SITE = 'vova';

const { runRenderJob } = await import('./render-manifest.ts');

describe('runRenderJob', () => {
  let dir: string;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'render-manifest-'));
  });

  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  /** Runs the job over `hashes`, a render's name to its source hash, and says which it rendered. */
  async function rendered(
    hashes: Record<string, string | undefined>,
  ): Promise<string[]> {
    const names: string[] = [];

    await runRenderJob(
      {
        label: 'render',
        manifestName: 'renders.json',
        isOutput: (name) => name.endsWith('.out'),
        manifestDirs: [dir],
        entries: Object.entries(hashes).map(([name, sourceHash]) => ({
          outputPath: path.join(dir, name),
          sourceHash,
        })),
        render: (stale) => {
          for (const { outputPath } of stale) {
            fs.writeFileSync(outputPath, '');
            names.push(path.basename(outputPath));
          }
        },
      },
      false,
    );

    return names;
  }

  it('renders an entry again only once its hash moves', async () => {
    assert.deepEqual(await rendered({ 'a.out': '1', 'b.out': '1' }), [
      'a.out',
      'b.out',
    ]);
    assert.deepEqual(await rendered({ 'a.out': '1', 'b.out': '2' }), ['b.out']);
  });

  it('prunes a render nothing asks for', async () => {
    await rendered({ 'a.out': '1', 'b.out': '1' });
    await rendered({ 'a.out': '1' });

    assert.deepEqual(fs.readdirSync(dir).toSorted(), ['a.out', 'renders.json']);
  });

  it('never takes a render made without a hash for a fresh one', async () => {
    await rendered({ 'a.out': '1' });

    assert.deepEqual(await rendered({ 'a.out': undefined }), ['a.out']);
    assert.deepEqual(await rendered({ 'a.out': undefined }), ['a.out']);
    assert.deepEqual(await rendered({ 'a.out': '1' }), ['a.out']);
    assert.deepEqual(await rendered({ 'a.out': '1' }), []);
  });
});
