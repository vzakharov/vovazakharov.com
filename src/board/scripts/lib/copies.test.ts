import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { accountKey, copiesFile, copyNotice, parseCopies } from './copies.ts';

const ORGANIZATION = '0a1b2c3d-0000-4000-8000-000000000001';
const URL = 'https://claude.ai/artifact/abc123';

describe('copies', () => {
  // `test_board_notice.py` pins the same pair: the hook and the build must agree.
  it('keys an account as the board-notice hook does', () => {
    assert.equal(accountKey(ORGANIZATION), '1fcf3b1435bd');
  });

  it("sits beside the board's file", () => {
    assert.equal(copiesFile('a/config/cube.yaml'), 'a/config/copies.json');
  });

  it('refuses a key that is not an account key, and an address that is not an artifact', () => {
    assert.throws(() => parseCopies(`{"${ORGANIZATION}": "${URL}"}`));
    assert.throws(() => parseCopies('{"f4b0caba8fa8": "https://a.b/c"}'));
  });

  it("names this account's copy, or asks for one", () => {
    const copies = parseCopies(`{"${accountKey(ORGANIZATION)}": "${URL}"}`);
    assert.match(copyNotice(copies, ORGANIZATION, 'f'), /abc123/);
    assert.match(copyNotice({}, ORGANIZATION, 'f'), /has no copy in f/);
    assert.match(copyNotice(copies, undefined, 'f'), /no telling/);
  });
});
