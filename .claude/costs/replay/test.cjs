'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { collect, summarize, tokenizer } = require('./collect.cjs');

const size = (s) => s.length;
const user = {
  id: 'u',
  type: 'userMessage',
  content: [{ type: 'text', text: 'private' }, { type: 'image' }],
};
const answer = { id: 'a', type: 'agentMessage', text: 'secret' };
const child = {
  id: 's',
  type: 'subAgentActivity',
  kind: 'started',
  agentThreadId: 'child',
};
function turn(id, items) {
  return { id, status: 'completed', startedAt: 1, completedAt: 2, items };
}
function response(id, turns, nextCursor = null) {
  return {
    thread: { id, model: id === 'root' ? 'gpt-6.3-astra' : null },
    page: { order: 'newest_first', hasMore: !!nextCursor, nextCursor },
    turns,
  };
}

test('older items and turns come first, children visited once, skipped turns excluded', async () => {
  const read = async (q) => {
    if (q.threadId === 'child')
      return response('child', [
        turn('c', [answer, { ...child, agentThreadId: 'root' }]),
      ]);
    assert.equal(q.threadId, 'root');
    if (q.itemCursor)
      return { threadId: 'root', turnId: 'earlier', items: [user] };
    if (q.cursor)
      return response('root', [
        { ...turn('earlier', [answer]), nextItemCursor: 'older' },
      ]);
    return JSON.stringify(
      response(
        'root',
        [
          { ...turn('live', [user]), status: 'inProgress' },
          { ...turn('late', [user]), completedAt: 4 },
          turn('recent', [
            child,
            { ...child, id: 'repeat' },
            {
              ...child,
              id: 'other',
              kind: 'interacted',
              agentThreadId: 'other',
            },
            answer,
          ]),
        ],
        'next',
      ),
    );
  };
  const data = await collect(read, size, 'root', { through: 3 });
  assert.equal(data.records.length, 3);
  assert.equal(data.assumedModels, 1);
  assert.equal(data.skipped, 2);
  assert.equal(data.records[2].model, 'gpt-6.3-astra');
  assert.equal(data.records[0].media, 1);
  assert.deepEqual(data.records[0].events, [
    ['user', 7, 0, 0, 0],
    ['reply', 0, 6, 0, 0],
  ]);
  assert.doesNotMatch(
    JSON.stringify(data),
    /private|secret|child|root|earlier|other/,
  );
});

test('reject duplicate items, repeated cursors, page mismatch and invalid dates', async () => {
  const check = (items, changed = {}) =>
    collect(
      async () => response('root', [{ ...turn('one', items), ...changed }]),
      size,
      'root',
    );
  await assert.rejects(check([user, user]), /duplicate item/);
  await assert.rejects(check([answer], { startedAt: null }), /times/);
  await assert.rejects(
    collect(async () => response('root', [], 'same'), size, 'root'),
    /Repeated/,
  );
  await assert.rejects(
    collect(async () => response('other', []), size, 'root'),
    /Unexpected/,
  );
  await assert.rejects(
    collect(
      async (q) =>
        q.itemCursor
          ? { threadId: 'root', turnId: 'wrong', items: [] }
          : response('root', [
              { ...turn('t', [answer]), nextItemCursor: 'next' },
            ]),
      size,
      'root',
    ),
    /Unexpected/,
  );
});

test('retries clipped pages, retaining a genuine item limit warning', async () => {
  const sizes = [];
  const data = await collect(
    async (q) => {
      if (!q.itemCursor)
        return response('root', [
          { ...turn('one', [answer]), nextItemCursor: 'older' },
        ]);
      sizes.push(q.itemLimit);
      const item =
        q.itemLimit > 12
          ? { id: 'com', type: 'commandExecution', truncated: true }
          : {
              id: 'com',
              type: 'commandExecution',
              command: 'git',
              output: { text: 'foo', truncated: true },
            };
      return { threadId: 'root', turnId: 'one', items: [item] };
    },
    size,
    'root',
  );
  assert.deepEqual(sizes, [40, 12]);
  assert.equal(data.records[0].clipped, 1);
  assert.equal(data.records[0].missing, 0);
});

test('only visible text enters the counter, wrappers and binary data excluded', () => {
  const seen = [];
  const cmd = {
    type: 'commandExecution',
    command: '/bin/bash -lc base64',
    output: { text: 'x'.repeat(600) },
  };
  const r = summarize(
    turn('t', []),
    [
      cmd,
      cmd,
      { type: 'reasoning', text: 'private' },
      cmd,
      { type: 'contextCompaction' },
      answer,
    ],
    (s) => {
      seen.push(s);
      return s.length;
    },
  );
  assert.deepEqual(r.events, [
    ['command', 0, 6, 0, 2],
    ['command', 0, 6, 1, 2],
    ['command', 0, 6, 0, 2],
    ['reset', 0, 0, 0, 0],
    ['reply', 0, 6, 0, 0],
  ]);
  assert.equal(r.encodedMedia, 3);
  assert.deepEqual(seen.filter(Boolean), [
    'base64',
    'base64',
    'base64',
    'secret',
  ]);
});

// Optional, runs against the locally verified vocabulary after the first capture.
test(
  'matches reference o200k_base counts',
  { skip: !process.env.CODEX_TEST_VOCAB },
  () => {
    const raw = require('node:fs').readFileSync(
      process.env.CODEX_TEST_VOCAB,
      'utf8',
    );
    const count = tokenizer(JSON.parse(raw.slice(15, -1)));
    assert.deepEqual(
      [
        'Hello there',
        'Hi there 👋',
        'Привет, мир!',
        'привет 👩‍💻 — С♯ 😃 47.8',
        'ありがとう世界',
        '   123 abc\nHELLO WORLD!  \n',
      ].map(count),
      [2, 4, 5, 17, 2, 10],
    );
  },
);
