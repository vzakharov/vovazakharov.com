// Runs in the Codex tools host. The only persisted data is a count file.
// The host has no Node APIs. Keep this module usable in both V8 and Node.
'use strict';

function tokenizer({ pat_str, bpe_ranks }) {
  const pattern = new RegExp(pat_str, 'gu');
  const vocab = new Map(),
    memo = new Map();
  for (const [rank, encoded] of bpe_ranks.slice(4).split(' ').entries()) {
    const bytes = Uint8Array.fromBase64
      ? String.fromCharCode(...Uint8Array.fromBase64(encoded))
      : atob(encoded);
    vocab.set(bytes, rank);
  }
  if (vocab.size !== 199998) throw Error('Wrong o200k_base rank count');
  function length(piece) {
    if (vocab.has(piece)) return 1;
    if (memo.has(piece)) return memo.get(piece);
    const parts = piece.split('');
    while (parts.length > 1) {
      let best = Infinity,
        at = -1;
      for (let i = 0; i < parts.length - 1; i++) {
        const rank = vocab.get(parts[i] + parts[i + 1]);
        if (rank < best) {
          best = rank;
          at = i;
        }
      }
      if (at < 0) break;
      parts.splice(at, 2, parts[at] + parts[at + 1]);
    }
    if (memo.size < 100000) memo.set(piece, parts.length);
    return parts.length;
  }
  return (s) => {
    let n = 0;
    for (const [piece] of s.matchAll(pattern)) {
      // The host lacks TextEncoder. Convert Unicode to UTF-8 bytes.
      const bytes = /[^\x00-\x7f]/.test(piece)
        ? unescape(encodeURIComponent(piece.toWellFormed()))
        : piece;
      n += length(bytes);
    }
    return n;
  };
}

function summarize(turn, items, count) {
  const row = {
    started: turn.startedAt,
    ended: turn.completedAt,
    items: items.length,
    clipped: 0,
    missing: 0,
    media: 0,
    encodedMedia: 0,
    compactions: 0,
    events: [],
  };
  let adjacent = false;
  for (const item of items) {
    let kind,
      src = '',
      out = '',
      encoded = false;
    const prev = adjacent;
    adjacent = false;
    if (item.truncated) row.missing++;
    const clipped = !!(
      item.output?.truncated ||
      item.commandTruncated ||
      item.argumentsPreview ||
      item.result?.truncated
    );
    if (clipped) row.clipped++;
    switch (item.type) {
      case 'contextCompaction':
        row.compactions++;
        row.events.push(['reset', 0, 0, 0, 0]);
        continue;
      case 'userMessage':
        kind = 'user';
        for (const x of item.content || []) {
          if (typeof x === 'string') src += x;
          else if (x.type === 'text') src += x.text || '';
          else row.media++;
        }
        if (!src && item.truncated) src = item.preview || '';
        break;
      case 'agentMessage':
        kind = 'reply';
        out = item.text || item.preview || '';
        break;
      case 'commandExecution':
        kind = 'command';
        out = (item.command || item.preview || '').replace(
          /^\/bin\/bash -lc /,
          '',
        );
        src = item.output?.text || '';
        if (out.includes('base64')) {
          src = src.replace(/[A-Za-z0-9+/=]{512,}/g, () => {
            encoded = true;
            return '';
          });
          if (encoded) row.encodedMedia++;
        }
        break;
      case 'mcpToolCall':
      case 'dynamicToolCall':
        kind = 'tool';
        out = item.arguments || item.argumentsPreview || item.preview || '';
        src = item.result?.text || item.output?.text || '';
        break;
      case 'fileChange':
        kind = 'edit';
        out = item.changes || item.preview || '';
        break;
      case 'imageView':
      case 'imageGeneration':
        row.media++;
        continue;
      default:
        continue;
    }
    const tokens = (x) => count(typeof x === 'string' ? x : JSON.stringify(x));
    const input = tokens(src),
      output = tokens(out);
    if (!input && !output) continue;
    adjacent = ['tool', 'edit', 'command'].includes(kind);
    row.events.push([
      kind,
      input,
      output,
      Number(prev && adjacent),
      encoded ? 2 : Number(clipped),
    ]);
  }
  return row;
}

async function page(read, query) {
  for (let n = 0; n < 4; n++) {
    try {
      const raw = await read({
        includeOutputs: true,
        maxOutputCharsPerItem: 20000,
        ...query,
      });
      const result = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (result?.turns || result?.items) return result;
    } catch {
      /* Retry without repeating any raw history in the error. */
    }
    if (n < 3)
      await new Promise((resolve) => setTimeout(resolve, 300 * (n + 1)));
  }
  throw Error(
    'Thread history unavailable. Check read_thread access and retry.',
  );
}

async function turnsFor(read, threadId, root) {
  const turns = [],
    seen = new Set();
  let cursor, model;
  do {
    if (seen.has(cursor)) throw Error('Repeated turn cursor');
    seen.add(cursor);
    let r;
    for (const itemLimit of root ? [1] : [24, 1]) {
      r = await page(read, { threadId, cursor, turnLimit: 10, itemLimit });
      if (!r.turns.some((t) => t.items.some((i) => i.truncated))) break;
    }
    if (
      r.thread?.id !== threadId ||
      r.page?.order !== 'newest_first' ||
      !!r.page.hasMore !== !!r.page.nextCursor
    )
      throw Error('Unexpected thread page');
    model ??= r.thread.model;
    turns.push(...r.turns);
    cursor = r.page.nextCursor;
  } while (cursor);
  return { model, turns: turns.reverse() };
}

async function itemsFor(read, threadId, turn) {
  const pages = [turn.items],
    seen = new Set();
  let itemCursor = turn.nextItemCursor;
  while (itemCursor) {
    if (seen.has(itemCursor)) throw Error('Repeated item cursor');
    seen.add(itemCursor);
    // The host may clip a whole page even when individual items fit.
    let r;
    for (const itemLimit of [40, 12, 3, 1]) {
      r = await page(read, { threadId, itemCursor, itemLimit });
      if (r.threadId !== threadId || r.turnId !== turn.id)
        throw Error('Unexpected item page');
      if (!r.items.some((i) => i.truncated)) break;
    }
    pages.push(r.items);
    itemCursor = r.nextItemCursor;
  }
  const items = pages.reverse().flat();
  if (
    items.some((i) => !i.id) ||
    new Set(items.map((i) => i.id)).size !== items.length
  )
    throw Error('Missing or duplicate item ID');
  return items;
}

async function collect(
  read,
  count,
  threadId,
  { through = Infinity, onProgress } = {},
) {
  if (!threadId || !(through > 0))
    throw Error('Need a thread ID and a valid cutoff');
  const data = {
    format: 'codex-visible-v1',
    model: null,
    skipped: 0,
    unlinked: 0,
    assumedModels: 0,
    records: [],
  };
  const queue = new Map([[threadId, null]]);
  const turnIds = new Set();
  let index = 0;
  // Fetch siblings concurrently, then assign anonymous labels in discovery order.
  while (index < queue.size) {
    const batch = Array.from(queue.entries()).slice(index, index + 3);
    const fetched = await Promise.all(
      batch.map(async ([id, parent]) => {
        const { model, turns } = await turnsFor(read, id, id === threadId);
        const rows = [],
          children = [];
        for (const turn of turns) {
          if (!turn.id || turnIds.has(turn.id))
            throw Error('Missing or duplicate turn ID');
          turnIds.add(turn.id);
          if (turn.status !== 'completed' || turn.completedAt > through) {
            data.skipped++;
            continue;
          }
          if (
            !Number.isFinite(turn.startedAt) ||
            !Number.isFinite(turn.completedAt) ||
            turn.completedAt < turn.startedAt
          )
            throw Error('Invalid turn times');
          const items = await itemsFor(read, id, turn);
          for (const item of items) {
            if (item.type !== 'subAgentActivity' || item.kind !== 'started')
              continue;
            if (item.agentThreadId) children.push(item.agentThreadId);
            else data.unlinked++;
          }
          rows.push(summarize(turn, items, count));
        }
        return { id, rows, children, model: model || parent, assumed: !model };
      }),
    );
    for (const { id, model, assumed, rows, children } of fetched) {
      if (model && !/^gpt-[a-zA-Z0-9._-]+$/.test(model))
        throw Error('Unexpected Codex model');
      if (id === threadId) data.model = model || null;
      else if (assumed) data.assumedModels++;
      const agent = index ? 'agent-' + String(index).padStart(2, '0') : 'main';
      for (const row of rows) data.records.push({ agent, model, ...row });
      for (const child of children)
        if (!queue.has(child)) queue.set(child, model);
      index++;
      onProgress?.({
        threadsRead: index,
        threadsFound: queue.size,
        turns: data.records.length,
      });
    }
  }
  if (!data.records.length) throw Error('No completed turns at this cutoff');
  return data;
}

module.exports = { tokenizer, summarize, collect };

// Entrypoint for a trusted checkout in the Codex tools host.
async function run(
  { codex_app__read_thread: read, exec_command: exec },
  { threadId, through, workdir, onProgress } = {},
) {
  if (!read) throw Error('This host does not expose read_thread');
  const shell = async (cmd, max_output_tokens = 4096) => {
    const r = await exec({
      cmd,
      workdir,
      max_output_tokens,
      yield_time_ms: 30000,
    });
    if (r.exit_code !== 0)
      throw Error('Cost command failed: ' + r.output.slice(-400));
    return r.output;
  };
  threadId ??= (await shell('printf %s "$CODEX_THREAD_ID"')).trim();
  let raw = '';
  for (let i = 0; i < 6; i++)
    raw += await shell('python3 .claude/costs/replay/vocab.py ' + i, 1000000);
  const data = await collect(read, tokenizer(JSON.parse(raw)), threadId, {
    through,
    onProgress,
  });
  const dir = (await shell('mktemp -d tmp/codex-costs/run.XXXXXXXX')).trim();
  if (!/^tmp\/codex-costs\/run\.[a-zA-Z0-9]+$/.test(dir))
    throw Error('Bad output path');
  const file = dir + '/history-counts.json';
  const json = JSON.stringify(data);
  // Only the closed count schema crosses into the shell. Never send text, IDs or cursors.
  for (let i = 0; i < json.length; i += 64000) {
    const chunk = json.slice(i, i + 64000).replaceAll("'", "'\\''");
    await shell("printf %s '" + chunk + "' >> " + file);
  }
  await shell('cp .claude/costs/prices.json ' + dir + '/prices.json');
  try {
    const report = await shell(
      `python3 .claude/costs/estimate_codex.py ${file} --prices ${dir}/prices.json ` +
        `--csv ${dir}/turns.csv --html ${dir}/report.html > ${dir}/report.json && cat ${dir}/report.json`,
    );
    return { file, report: JSON.parse(report) };
  } catch (error) {
    throw Error(
      'Counts saved at ' +
        file +
        '. Replay with --model if metadata is missing. ' +
        error.message,
    );
  }
}
module.exports.run = run;
