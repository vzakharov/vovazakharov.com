import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { it } from 'node:test';

import { withPrintOrigin } from './print-origin.ts';

it('serves an export with its scripts blocked', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'print-origin-'));

  t.after(() => {
    fs.rmSync(dir, { recursive: true });
  });
  fs.writeFileSync(path.join(dir, 'page.html'), '<p>drawn</p>');

  await withPrintOrigin({ serve: 'export', dir }, async (origin) => {
    const response = await fetch(`${origin}/page`);

    assert.equal(await response.text(), '<p>drawn</p>');
    assert.equal(
      response.headers.get('content-security-policy'),
      "script-src 'none'",
    );
  });
});
