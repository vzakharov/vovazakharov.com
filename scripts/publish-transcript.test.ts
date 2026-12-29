import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';

import { LIMIT } from './line-limit';

// test-reads: scripts/publish-transcript.py scripts/session-qa.py
// test-reads: scripts/lib/cli.py scripts/lib/session_transcript.py

const SCRIPT = path.resolve(import.meta.dirname, 'publish-transcript.py');
const SESSION = '0a1b2c3d-0000-4000-8000-000000000000';
const PUBLISHED = '2026-01-02T03-04-claude-0a1b2c3d.md';

let root: string;
let out: string;

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), 'publish-transcript-'));
  out = path.join(root, 'research/swarm/transcripts');
  spawnSync('git', ['init', '-q'], { cwd: root });
  mkdirSync(out, { recursive: true });
  writeFileSync(path.join(root, 'research/swarm/paper.tex'), '');
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

type PublishParams = {
  answer: string;
  edits?: Array<Record<string, string>>;
  paper?: string;
  /** How many times over the question is asked and answered. */
  turns?: number;
};

const publish = ({
  answer,
  edits = [],
  paper = 'swarm',
  turns = 1,
}: PublishParams) => {
  const transcript = path.join(root, `${SESSION}.jsonl`);
  const records = Array.from({ length: turns }, () => [
    {
      type: 'user',
      origin: { kind: 'human' },
      timestamp: '2026-01-02T03:04:05.000Z',
      message: { content: 'Can a swarm think?' },
    },
    {
      type: 'assistant',
      timestamp: '2026-01-02T03:04:09.000Z',
      message: { content: [{ type: 'text', text: answer }] },
    },
  ]).flat();
  writeFileSync(
    transcript,
    records.map((record) => JSON.stringify(record)).join('\n'),
  );
  writeFileSync(
    path.join(out, '0a1b2c3d.json'),
    JSON.stringify({ intro: 'Where the paper began.', edits }),
  );
  const { status, stderr } = spawnSync(
    'python3',
    ['-B', SCRIPT, paper, '--transcript', transcript],
    { cwd: root, encoding: 'utf8' },
  );
  return { status, stderr };
};

const published = () => readdirSync(out).filter((name) => name.endsWith('.md'));

describe('publish-transcript', () => {
  it('opens the copy with the introduction and keeps what was said', () => {
    assert.equal(publish({ answer: 'Slowly.' }).status, 0);
    const text = readFileSync(path.join(out, PUBLISHED), 'utf8');
    assert.match(text, /^<!-- session .* -->\n\nWhere the paper began\.\n\n# /);
    assert.match(text, /Can a swarm think\?[^]*Slowly\.\n$/);
  });

  it('replaces a line and adds a note under one', () => {
    const { status } = publish({
      answer: 'Name: Bob\n\nSlowly.',
      edits: [
        { line: 'Name:', replace: 'Name: *[omitted]*' },
        { line: 'Slowly', note: '*[The rest was withheld.]*' },
      ],
    });
    assert.equal(status, 0);
    assert.match(
      readFileSync(path.join(out, PUBLISHED), 'utf8'),
      /Name: \*\[omitted]\*\n\nSlowly\.\n\n\*\[The rest was withheld\.]\*\n$/,
    );
  });

  it('keeps every part within the line limit, the introduction included', () => {
    // Two turns of 199 lines, which with the header fill one part to the limit.
    const answer = Array.from({ length: 190 }).fill('Slowly.').join('\n');
    assert.equal(publish({ answer, turns: 2 }).status, 0);
    assert.equal(published().length, 2);
    const lengths = published().map(
      (name) =>
        readFileSync(path.join(out, name), 'utf8').split('\n').length - 1,
    );
    assert.ok(Math.max(...lengths) <= LIMIT, String(lengths));
  });

  it('fails on an edit whose line is gone or not the only one', () => {
    for (const answer of ['Slowly.', 'Name: Bob\nName: Ann'])
      assert.equal(
        publish({ answer, edits: [{ line: 'Name:', replace: '' }] }).status,
        1,
      );
    assert.deepEqual(published(), []);
  });

  for (const [kind, secret] of [
    ['e-mail address', 'bob@example.com'],
    ['path inside the machine', '/root/.claude/projects'],
    ['credential', `ghp_${'a1'.repeat(18)}`],
  ] as const)
    it(`writes nothing while an unedited ${kind} is left, and does not repeat it`, () => {
      const { status, stderr } = publish({ answer: `Ask ${secret} about it.` });
      assert.equal(status, 1);
      assert.ok(stderr.includes(kind));
      assert.ok(!stderr.includes(secret));
      assert.deepEqual(published(), []);
    });

  it('leaves the earlier copy alone when it refuses the next', () => {
    publish({ answer: 'Slowly.' });
    assert.equal(publish({ answer: 'Ask bob@example.com.' }).status, 1);
    assert.match(readFileSync(path.join(out, PUBLISHED), 'utf8'), /Slowly\./);
  });

  it('refuses a paper that does not exist', () => {
    assert.equal(publish({ answer: 'Slowly.', paper: 'swam' }).status, 1);
  });
});
