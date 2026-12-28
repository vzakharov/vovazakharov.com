import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it, type TestContext } from 'node:test';

import { withPrintOrigin } from './print-origin.ts';

/** Serves an export of one page and returns the policy that page came with. */
async function policyOf(
  t: TestContext,
  blockScripts?: boolean,
): Promise<string | null> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'print-origin-'));

  t.after(() => {
    fs.rmSync(dir, { recursive: true });
  });
  fs.writeFileSync(path.join(dir, 'page.html'), '<p>drawn</p>');

  let policy: string | null = null;

  await withPrintOrigin(
    { serve: 'export', dir, blockScripts },
    async (origin) => {
      const response = await fetch(`${origin}/page`);

      assert.equal(await response.text(), '<p>drawn</p>');
      policy = response.headers.get('content-security-policy');
    },
  );

  return policy;
}

describe('an export', () => {
  it('is served with its scripts blocked for a print that asks', async (t) => {
    assert.equal(await policyOf(t, true), "script-src 'none'");
  });

  it('is served with its scripts running for the tools that play it', async (t) => {
    assert.equal(await policyOf(t), null);
  });
});
